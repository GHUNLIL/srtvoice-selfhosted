import { open } from 'node:fs/promises';
import { parentPort, workerData } from 'node:worker_threads';

const SAMPLE_RATE = 22050;
const littleEndian = new Uint8Array(Uint16Array.of(1).buffer)[0] === 1;

export function parseSrt(source) {
  const lines = source
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/\r\n?/g, '\n')
    .split('\n');
  const timing =
    /^\s*(\d+):([0-5]\d):([0-5]\d)[,.](\d{1,3})\s*-->\s*(\d+):([0-5]\d):([0-5]\d)[,.](\d{1,3})(?:\s+.*)?$/;
  const number = /^\s*\d+\s*$/;
  const samples = (h, m, s, ms) =>
    Math.round(SAMPLE_RATE * (+h * 3600 + +m * 60 + +s + +ms.padEnd(3, '0') / 1000));
  const cues = [];
  let i = 0;
  while (i < lines.length) {
    if (!lines[i].trim()) {
      i++;
      continue;
    }
    const n = number.test(lines[i]) ? lines[i++].trim() : String(cues.length + 1);
    const times = timing.exec(lines[i++] || '');
    if (!times) throw new Error('请检查第 ' + n + ' 条字幕的时间码。');
    const start = samples(...times.slice(1, 5)),
      end = samples(...times.slice(5));
    if (end <= start) throw new Error('第 ' + n + ' 条字幕的结束时间须晚于开始时间。');
    if (end > SAMPLE_RATE * 3600 * 6) throw new Error('单个文件的时间轴上限为 6 小时。');
    const body = [];
    while (i < lines.length && lines[i].trim() && !timing.test(lines[i])) {
      if (
        number.test(lines[i]) &&
        timing.test(lines[i + 1] || '') &&
        (body.length || +lines[i] === +n + 1)
      )
        break;
      if (/^\s*\d+:.*-->/.test(lines[i])) throw new Error('第 ' + (i + 1) + ' 行的时间码有误。');
      body.push(lines[i++]);
    }
    const text = body
      .join(' ')
      .replace(/<\/?(?:b|i|u|font)\b[^>]*>/gi, '')
      .replace(/\{\\[^}]+\}/g, '')
      .replace(/\\[Nnh]/g, ' ')
      .trim();
    if (!text) throw new Error('第 ' + n + ' 条字幕缺少文字。');
    cues.push({ start, end, text, n });
  }
  if (!cues.length) throw new Error('文件中没有字幕。');
  return cues.sort((a, b) => a.start - b.start);
}

function narrationGroups(cues) {
  const groups = [];
  for (const cue of cues) {
    const prev = groups.at(-1);
    const overlaps = prev && cue.start < prev.end;
    if (
      prev &&
      cue.start - prev.end <= SAMPLE_RATE * 0.38 &&
      Math.max(prev.end, cue.end) - prev.start <= SAMPLE_RATE * 7.6 &&
      prev.text.length + cue.text.length <= 220 &&
      (overlaps || !/[。！？.!?…][」』）)”’"']*$/u.test(prev.text))
    ) {
      const space =
        /[\p{Script=Latin}\p{Script=Hangul}\d]$/u.test(prev.text) &&
        /^[\p{Script=Latin}\p{Script=Hangul}\d]/u.test(cue.text);
      prev.text += (space ? ' ' : '') + cue.text;
      prev.end = Math.max(prev.end, cue.end);
    } else {
      if (overlaps) {
        if (prev.start === cue.start)
          throw new Error('第 ' + cue.n + ' 条字幕与前一条同时开始，请调整时间或合并文字。');
        prev.end = cue.start;
      }
      groups.push({ ...cue });
    }
  }
  return groups;
}

function trimNarrationEdges(source) {
  // Limit trimming to near-digital silence from TTS. Leave a margin for soft consonants.
  const limit = Math.round(SAMPLE_RATE * 0.125),
    margin = Math.round(SAMPLE_RATE * 0.008);
  let first = 0,
    last = source.length;
  while (first < limit && first < last && Math.abs(source[first]) <= 17) first++;
  while (last > source.length - limit && last > first && Math.abs(source[last - 1]) <= 17) last--;
  return source.subarray(Math.max(0, first - margin), Math.min(source.length, last + margin));
}

// Estimate a representative voiced pitch for the Hz offset shown by the UI.
function basePitch(input) {
  const periods = [];
  const stride = Math.max(512, Math.floor(input.length / 20));
  for (let i = 0; i + 800 < input.length; i += stride) {
    let best = 0.65,
      period = 0;
    for (let lag = 55; lag < 300; lag++) {
      let cross = 0,
        a = 1,
        b = 1;
      for (let j = 0; j < 480; j += 4) {
        const x = input[i + j],
          y = input[i + j + lag];
        cross += x * y;
        a += x * x;
        b += y * y;
      }
      const score = cross / Math.sqrt(a * b) - lag * 0.00018;
      if (score > best) {
        best = score;
        period = lag;
      }
    }
    if (period) periods.push(SAMPLE_RATE / period);
  }
  periods.sort((a, b) => a - b);
  return periods[Math.floor(periods.length / 2)] || 165;
}

function resample(source, ratio) {
  const result = new Int16Array(Math.max(1, Math.round(source.length / ratio)));
  for (let i = 0; i < result.length; i++) {
    const pos = Math.min(i * ratio, source.length - 1);
    const left = Math.floor(pos);
    result[i] =
      source[left] + (pos - left) * (source[Math.min(left + 1, source.length - 1)] - source[left]);
  }
  return result;
}

function characterParts(text) {
  const chunks = [];
  const maxLength = 240;
  let current = [];
  for (const phrase of text.match(/[^。！？、，,.!?]+[。！？、，,.!?]*|[。！？、，,.!?]+/gu) || []) {
    const chars = Array.from(phrase);
    if (current.length && current.length + chars.length > maxLength) {
      chunks.push(current.join(''));
      current = [];
    }
    for (let i = 0; i < chars.length; i += maxLength) {
      const fragment = chars.slice(i, i + maxLength);
      if (fragment.length === maxLength) chunks.push(fragment.join(''));
      else current.push(...fragment);
    }
  }
  if (current.length) chunks.push(current.join(''));
  return chunks.filter((part) => part.trim());
}

function decodeWave(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE')
    throw Error('引擎返回的 WAV 无效。');
  let format, channels, rate, bits, pcm;
  for (let offset = 12; offset + 8 <= bytes.length; ) {
    const size = bytes.readUInt32LE(offset + 4),
      start = offset + 8,
      id = bytes.toString('ascii', offset, offset + 4);
    if (id === 'fmt ' && size >= 16 && start + 16 <= bytes.length) {
      format = bytes.readUInt16LE(start);
      channels = bytes.readUInt16LE(start + 2);
      rate = bytes.readUInt32LE(start + 4);
      bits = bytes.readUInt16LE(start + 14);
      if (format === 65534 && size >= 40 && start + 40 <= bytes.length)
        format = bytes.readUInt16LE(start + 24);
    }
    if (id === 'data') {
      pcm = bytes.subarray(start, start + size);
      break;
    }
    offset = start + size + (size % 2);
  }
  if (
    !pcm ||
    !(rate >= 8000 && rate <= 192000) ||
    !(channels >= 1 && channels <= 8) ||
    !((format === 1 && bits === 16) || (format === 3 && bits === 32))
  )
    throw Error('引擎返回了不支持的 WAV 编码。');
  const width = bits / 8,
    frames = Math.floor(pcm.length / (width * channels));
  if (!frames) throw Error('引擎返回了空音频。');
  if (littleEndian && format === 1 && channels === 1 && pcm.byteOffset % 2 === 0) {
    const mono = new Int16Array(pcm.buffer, pcm.byteOffset, frames);
    return rate === SAMPLE_RATE ? mono : resample(mono, rate / SAMPLE_RATE);
  }
  const mono = new Int16Array(frames);
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let j = 0; j < channels; j++) {
      const p = (i * channels + j) * width;
      sum += format === 3 ? 32767 * pcm.readFloatLE(p) : pcm.readInt16LE(p);
    }
    mono[i] = Math.round(Math.min(32767, Math.max(-32768, sum / channels)));
  }
  return rate === SAMPLE_RATE ? mono : resample(mono, rate / SAMPLE_RATE);
}

// WSOLA emits one hop at a time so long stretches never allocate a timeline-sized array.
function* fitBlocks(source, length) {
  if (source.length === length) {
    yield source;
    return;
  }
  const hop = Math.min(330, Math.floor(Math.min(source.length, length) / 4));
  if (hop < 8) {
    for (let i = 0; i < length; i += 8192) {
      const block = new Int16Array(Math.min(8192, length - i));
      for (let j = 0; j < block.length; j++) {
        const p = ((i + j) * source.length) / length,
          k = Math.floor(p);
        block[j] = source[k] + (p - k) * (source[Math.min(k + 1, source.length - 1)] - source[k]);
      }
      yield block;
    }
    return;
  }
  yield source.subarray(0, hop);
  let tail = source.subarray(hop, 2 * hop);
  for (let out = hop; out < length; out += hop) {
    const count = Math.min(2 * hop, length - out),
      take = Math.min(hop, count);
    const center = Math.min(
      source.length - count,
      Math.round((out * (source.length - 2 * hop)) / (length - 2 * hop)),
    );
    let best = center,
      score = -Infinity;
    for (let p = Math.max(0, center - 145); p <= Math.min(source.length - count, center + 145); p += 3) {
      let dot = 0,
        power = 1;
      for (let j = 0; j < take; j += 5) {
        dot += tail[j] * source[p + j];
        power += source[p + j] ** 2;
      }
      const weight = dot / Math.sqrt(power);
      if (weight > score) {
        score = weight;
        best = p;
      }
    }
    const block = new Int16Array(take);
    for (let j = 0; j < take; j++) block[j] = tail[j] * (1 - j / hop) + source[best + j] * (j / hop);
    yield block;
    tail = source.subarray(best + hop, best + count);
  }
}

function waveHeader(length) {
  const head = Buffer.alloc(44);
  head.write('RIFF');
  head.writeUInt32LE(36 + length * 2, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(SAMPLE_RATE, 24);
  head.writeUInt32LE(SAMPLE_RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(length * 2, 40);
  return head;
}

// VoiceStudio's clone engines do not implement the OpenAI speed parameter.
// Apply the same pitch-preserving stretch used for subtitle timing.
export function adjustVoiceStudioRate(buffer, percent) {
  const pcm = decodeWave(buffer);
  if (!percent) return buffer;
  const length = Math.max(1, Math.round(pcm.length / (1 + percent / 100)));
  const output = Buffer.allocUnsafe(44 + length * 2);
  waveHeader(length).copy(output);
  let offset = 44;
  for (const block of fitBlocks(pcm, length)) {
    if (littleEndian) {
      const bytes = Buffer.from(block.buffer, block.byteOffset, block.byteLength);
      offset += bytes.copy(output, offset);
    } else {
      for (const sample of block) offset = output.writeInt16LE(sample, offset);
    }
  }
  return output;
}

async function writeAll(file, bytes, position) {
  let offset = 0;
  while (offset < bytes.length) {
    const { bytesWritten } = await file.write(bytes, offset, bytes.length - offset, position + offset);
    if (!bytesWritten) throw Error('无法写入音频文件。');
    offset += bytesWritten;
  }
}

export async function renderJob({ srt, settings, target, speak, onProgress }) {
  const subtitles = parseSrt(srt);
  const cues = settings.smart ? narrationGroups(subtitles) : subtitles;
  const file = await open(target, 'wx+', 0o600);
  const page = Buffer.alloc(65536);
  const pcmPage = new Int16Array(page.buffer, page.byteOffset, page.length / 2);
  let previousProgress = 0;
  let length = subtitles.reduce((n, c) => Math.max(n, c.end), 0),
    speechEnd = 0,
    writtenEnd = 0;
  try {
    for (const [i, cue] of cues.entries()) {
      const channels = [];
      let samples = 0;
      for (const part of characterParts(cue.text)) {
        const mono = decodeWave(await speak(part));
        samples += mono.length;
        if (samples > SAMPLE_RATE * 600) throw Error('单条字幕配音超过 10 分钟，请拆分该条字幕。');
        channels.push(mono);
      }
      if (!samples) throw Error('字幕文字无法生成语音。');
      let src = channels[0];
      if (channels.length > 1) {
        src = new Int16Array(samples);
        let p = 0;
        for (const ch of channels) {
          src.set(ch, p);
          p += ch.length;
        }
      }
      if (settings.smart) src = trimNarrationEdges(src);
      const duration = cue.end - cue.start;
      if (settings.smart && src.length > duration * 2)
        throw Error('第 ' + cue.n + ' 条旁白来不及读完，请缩短文字或延长时间。');
      const start = settings.natural ? Math.max(cue.start, speechEnd) : cue.start;
      const count = settings.natural
        ? src.length
        : settings.stretch
          ? duration
          : Math.min(duration, src.length);
      if (start + count > SAMPLE_RATE * 21600) throw Error('音频超过 6 小时，请拆分文件。');
      if (settings.pitch) {
        const base = basePitch(src);
        src = resample(src, Math.max(0.35, (base + settings.pitch) / base));
      }
      const gain = 1 + settings.volume / 100;
      let used = 0,
        pos = start;
      const flush = async () => {
        if (!used) return;
        const chunk = page.subarray(0, used);
        const at = 44 + pos * 2;
        if (pos < writtenEnd) {
          const mixed = Buffer.alloc(Math.min(used, (writtenEnd - pos) * 2));
          let r = 0;
          while (r < mixed.length) {
            const { bytesRead } = await file.read(mixed, r, mixed.length - r, at + r);
            if (!bytesRead) break;
            r += bytesRead;
          }
          for (let j = 0; j < mixed.length; j += 2)
            chunk.writeInt16LE(
              Math.max(-32768, Math.min(32767, chunk.readInt16LE(j) + mixed.readInt16LE(j))),
              j,
            );
        }
        await writeAll(file, chunk, at);
        pos += used / 2;
        used = 0;
      };
      for (const block of fitBlocks(src, count)) {
        for (let offset = 0; offset < block.length;) {
          const size = Math.min(block.length - offset, (page.length - used) / 2);
          if (littleEndian && gain === 1) {
            pcmPage.set(block.subarray(offset, offset + size), used / 2);
          } else {
            for (let j = 0; j < size; j++) {
              const sample = Math.max(-32768, Math.min(32767, block[offset + j] * gain));
              page.writeInt16LE(sample, used + j * 2);
            }
          }
          offset += size;
          used += size * 2;
          if (used === page.length) await flush();
        }
      }
      await flush();
      speechEnd = start + count;
      writtenEnd = Math.max(writtenEnd, speechEnd);
      length = Math.max(length, speechEnd);
      const progress = Math.floor(((i + 1) * 99) / cues.length);
      if (progress !== previousProgress) {
        previousProgress = progress;
        onProgress(progress);
      }
    }
    const head = waveHeader(length);
    await file.truncate(44 + length * 2);
    await writeAll(file, head, 0);
    await file.sync();
  } finally {
    await file.close();
  }
}

if (parentPort && workerData?.type === 'render') {
  const speak = (text) =>
    new Promise((resolve, reject) => {
      parentPort.once('message', (m) => (m.error ? reject(Error(m.error)) : resolve(m.wave)));
      parentPort.postMessage({ text });
    });
  try {
    await renderJob({
      ...workerData,
      speak,
      onProgress: (progress) => parentPort.postMessage({ progress }),
    });
    parentPort.postMessage({ done: true });
  } catch (error) {
    parentPort.postMessage({ error: error.code === 'ENOSPC' ? '服务器存储空间不足。' : error.message });
  } finally {
    parentPort.close();
  }
}
