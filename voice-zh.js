// These are display names. The engine's original voice IDs, model names and
// publisher-specified credits are used separately for synthesis and attribution.
const engineDisplayNamesZh = {
  aivis: '艾维斯语音',
  voicevox: '声匣',
  nemo: '声匣·基础音色',
  kokoro: '心声'
};

const voiceDisplayNamesZh = {
  aivis: {
    'AI Maid K1-3486': '智能女仆·一型3486号',
    'AI Maid K2-3481': '智能女仆·二型3481号',
    'AI Maid K2-3481 Multilingual': '智能女仆·二型3481号（多语版）',
    'Amene Lila': '阿梅内·莉拉',
    'F1': '情感女声一号',
    'F2': '情感女声二号',
    'Flow': '弗洛',
    'Lux': '卢克斯',
    'M1': '情感男声一号',
    'M2': '情感男声二号',
    'MarkN': '马克恩',
    'RakumaYue': '拉库玛·优衣',
    'TANAKA': '田中',
    'fumifumi': '芙米芙米',
    'kokuren_3rd': '科库莲（三代）',
    'kokuren_voice': '科库莲（原声版）',
    'morioki': '莫里奥基',
    'natto-z': '纳豆泽特',
    'yukyu': '尤久',
    'zonoko': '佐诺子',
    'かりん(現実20代女子AIボイチェン@リアボVC公式モデル)': '卡琳',
    'さつき(現実20代女子AIボイチェン@リアボVC公式モデル)': '皋月',
    'すきやき馬太郎': '寿喜烧马太郎',
    'すみれ(現実20代女子AIボイチェン@リアボVC公式モデル)': '堇',
    'にせ': '尼塞',
    'はきみて れく(瞭魅推 れく)': '瞭魅推·雷库',
    'ほのか(~現実20代女子AIボイチェン~リアボVC公式モデル)': '穗乃香',
    'まい': '麻衣',
    'まお': '真央',
    'みちのくあいり': '陆奥爱莉',
    'もえ(現実20代女子AIボイチェン@リアボVC公式モデル)': '萌',
    'らせつん': '罗刹',
    'るな': '露娜',
    'れな(現実20代女子AIボイチェン@リアボVC公式モデル)': '蕾娜',
    'ろてじん（匿名インタビュー風）': '罗特金（匿名采访）',
    'ろてじん（長老ボイス）': '罗特金（长老声线）',
    'わかな(現実20代女子AIボイチェン@リアボVC公式モデル)': '若菜',
    'コハク': '琥珀',
    'リダ / Lida（感情表現モデル）': '莉达（情感版）',
    '七日週_T2モデル': '七日周（二型）',
    '中2': '初中二年级',
    '六弦エレキ': '六弦电吉他',
    '凛音エル': '凛音·艾露',
    '地良谷詩_T3モデル': '地良谷诗（三型）',
    '夢咲舞空_T3モデル': '梦咲舞空（三型）',
    '大日椛_T2モデル': '大日椛（二型）',
    '宗周定昌': '宗周定昌',
    '木角空_T2モデル': '木角空（二型）',
    '桜音': '樱音',
    '梅𡵅弓哥_T3モデル': '梅𡵅弓哥（三型）',
    '楽町音穏_T3モデル': '乐町音稳（三型）',
    '水巻咲_T2モデル': '水卷咲（二型）',
    '澤原 玄二郎': '泽原玄二郎',
    '火山夢_T2モデル': '火山梦（二型）',
    '猩々博士 (雑談ボイス)': '猩猩博士（闲聊声线）',
    '矢月舞_T2モデル': '矢月舞（二型）',
    '立神ケイ': '立神圭',
    '結亜ナル': '结亚·娜露',
    '花音': '花音',
    '葉土此_T2モデル': '叶土此（二型）',
    '蒼月ハヤテ': '苍月疾风',
    '蝶舞和香_T3モデル': '蝶舞和香（三型）',
    '観測症': '观测症',
    '金苗(かなえ)': '金苗',
    '銀芽(ぎんが)': '银芽',
    '阿井田 茂': '阿井田茂',
    '雪降白華_T3モデル': '雪降白华（三型）',
    '騾馬原杏_T3モデル': '骡马原杏（三型）',
    '鰻川叶恵_T3モデル': '鳗川叶惠（三型）',
    '黄金笑_T2モデル': '黄金笑（二型）'
  },
  voicevox: {
    '四国めたん': '四国玫坦',
    'ずんだもん': '俊达萌',
    '春日部つむぎ': '春日部纺',
    '雨晴はう': '雨晴羽优',
    '波音リツ': '波音律',
    '玄野武宏': '玄野武宏',
    '白上虎太郎': '白上虎太郎',
    '青山龍星': '青山龙星',
    '冥鳴ひまり': '冥鸣日鞠',
    '九州そら': '九州空',
    'もち子さん': '年糕子',
    '剣崎雌雄': '剑崎雌雄',
    'WhiteCUL': '怀特·库尔',
    '後鬼': '后鬼',
    'No.7': '七号',
    'ちび式じい': '小个子爷爷',
    '櫻歌ミコ': '樱歌巫女',
    '小夜/SAYO': '小夜',
    'ナースロボ＿タイプＴ': '护士机器人（提型）',
    '†聖騎士 紅桜†': '圣骑士·红樱',
    '雀松朱司': '雀松朱司',
    '麒ヶ島宗麟': '麒岛宗麟',
    '春歌ナナ': '春歌娜娜',
    '猫使アル': '猫使阿尔',
    '猫使ビィ': '猫使比依',
    '中国うさぎ': '中国地方兔',
    '栗田まろん': '栗田玛隆',
    'あいえるたん': '艾露糖',
    '満別花丸': '满别花丸',
    '琴詠ニア': '琴咏妮娅',
    'Voidoll': '沃伊朵尔',
    'ぞん子': '佐恩子',
    '中部つるぎ': '中部剑',
    '離途': '离途',
    '黒沢冴白': '黑泽冴白',
    'ユーレイちゃん': '小幽灵',
    '東北ずん子': '东北俊子',
    '東北きりたん': '东北切蒲英',
    '東北イタコ': '东北伊达子',
    'あんこもん': '豆沙萌',
    '夜語トバリ': '夜语帷',
    '暁記ミタマ': '晓记御灵',
    '里石ユカ': '里石由佳',
    'ブイブイ・コバコ': '薇薇·小箱'
  },
  kokoro: {
    'jm_kumo': '云（男声）',
    'jf_alpha': '阿尔法（女声）',
    'jf_gongitsune': '小狐狸阿权（女声）',
    'jf_nezumi': '小鼠（女声）',
    'jf_tebukuro': '手套（女声）'
  }
};

const styleDisplayNamesZh = {
  '01_JOY': '喜悦',
  '02_ANGRY': '生气',
  '03_SAD': '悲伤',
  '04_FUN': '欢快',
  '05_SURPRISE': '惊讶',
  '06_CONTEMPT': '轻蔑',
  '07_FEAR': '害怕',
  '08_CONFUSE': '困惑',
  '09_NORMAL': '日常',
  '10_EXPLAIN': '解说',
  '11_ANNOUNCE': '播报',
  '12_WHISPER_ANGRY': '低语·生气',
  '12_WHISPER_CONTEMPT': '低语·轻蔑',
  '12_WHISPER_FEAR': '低语·害怕',
  '12_WHISPER_FUN': '低语·欢快',
  '12_WHISPER_JOY': '低语·喜悦',
  '12_WHISPER_SAD': '低语·悲伤',
  '13_LAZY_ANGRY': '慵懒·生气',
  '13_LAZY_NORMAL': '慵懒·日常',
  '13_LAZY_SAD': '慵懒·悲伤',
  'A': '风格一',
  'B': '风格二',
  'C': '风格三',
  'D': '风格四',
  'Anger': '生气',
  'Angry': '生气',
  'Calm': '平静',
  'Disgust': '厌恶',
  'Far': '远声',
  'Fear': '害怕',
  'Happy': '开心',
  'Heavy': '厚重',
  'Mid': '中等',
  'Negative': '消极',
  'Positive': '积极',
  'Sad': '悲伤',
  'Shout': '喊叫',
  'Silly': '搞怪',
  'Standard': '标准',
  'Surprise': '惊讶',
  'Surprised': '惊讶',
  'close': '近声',
  'close-shout': '近声喊叫',
  'far': '远声',
  'far-shout': '远声喊叫',
  'surprise': '惊讶',
  'hutuu_hutuu': '日常',
  'kanasimi_kanasimi': '悲伤',
  'odoroki_odoroki': '惊讶',
  'uresii_uresii': '开心',
  'あまあま': '甜软',
  'うきうき': '雀跃',
  'おこ': '生气',
  'おちつき': '沉稳',
  'おどおど': '畏缩',
  'おどろき': '惊讶',
  'かなしい': '难过',
  'かなしみ': '悲伤',
  'からかい': '打趣',
  'けだるげ': '慵懒',
  'こわがり': '胆怯',
  'ささやき': '轻声耳语',
  'しっとり': '沉静柔和',
  'しんけん': '认真',
  'せつなめ': '感伤',
  'たのしい': '愉快',
  'つぼみ': '花蕾',
  'つよつよ': '强势',
  'なみだめ': '含泪',
  'ぬいぐるみver.': '毛绒玩偶',
  'ねむたい': '困倦',
  'のんびり': '悠闲',
  'のーまる': '常规',
  'はきはき': '清晰利落',
  'びえーん': '放声大哭',
  'びくびく': '战战兢兢',
  'ふつう': '日常',
  'ふつー': '日常',
  'ぶりっ子': '装可爱',
  'ぷんぷん': '气鼓鼓',
  'へろへろ': '有气无力',
  'ほのぼの': '温馨',
  'よわよわ': '怯弱',
  'るんるん': '兴高采烈',
  'わーい': '欢呼',
  'アナウンス': '播报',
  'キュート': '可爱',
  'キュート2': '可爱二',
  'クイーン': '女王腔',
  'クール': '冷酷',
  'シリアス': '严肃',
  'セクシー': '性感',
  'セクシー／あん子': '性感（安子）',
  'ツクモちゃん': '小九十九',
  'ツンギレ': '恼羞成怒',
  'ツンツン': '傲娇',
  'デフォルト': '默认',
  'ニュートラル': '中性',
  'ノーマル': '常规',
  'ヒソヒソ': '窃窃私语',
  'ヘロヘロ': '有气无力',
  'ボーイ': '男孩',
  'ロリ': '稚嫩女声',
  '不機嫌': '不悦',
  '人見知り': '怕生',
  '人間ver.': '人形',
  '人間（怒り）ver.': '人形（生气）',
  '低血圧': '没精打采',
  '元気': '活泼',
  '元気２': '活泼二',
  '内緒話': '悄悄话',
  '呆れ': '无语',
  '哀しみ': '哀伤',
  '喜び': '喜悦',
  '囁き': '轻声耳语',
  '嫌悪': '厌恶',
  '嬉しい': '开心',
  '実況風': '现场解说',
  '幸せ': '幸福',
  '怒り': '生气',
  '恐れ': '害怕',
  '恐怖': '恐惧',
  '悲しい': '难过',
  '悲しみ': '悲伤',
  '愉悦': '愉悦',
  '感情的': '情绪激动',
  '明るい': '开朗',
  '普通': '日常',
  '楽々': '轻松',
  '標準': '标准',
  '標準２': '标准二',
  '泣き': '哭腔',
  '熱血': '热血',
  '甘々': '甜软',
  '第二形態': '第二形态',
  '絶望と敗北': '绝望与挫败',
  '落ち着き': '沉稳',
  '落ち着き２': '沉稳二',
  '覚醒': '觉醒',
  '読み聞かせ': '故事朗读',
  '通常': '日常',
  '驚き': '惊讶',
  '鬼ver.': '鬼形'
};

function engineNameZh(engineId, rawName) {
  return Object.hasOwn(engineDisplayNamesZh, engineId) ? engineDisplayNamesZh[engineId] : rawName;
}

function voiceNameZh(engineId, rawName) {
  // Nemo names such as 女声1 and 男声2 are already in Chinese.
  const names = voiceDisplayNamesZh[engineId];
  return names && Object.hasOwn(names, rawName) ? names[rawName] : rawName;
}

function styleNameZh(rawName) {
  return Object.hasOwn(styleDisplayNamesZh, rawName) ? styleDisplayNamesZh[rawName] : rawName;
}

// AivisHub publishes voice_timbre for each model at /v1/aivm-models/{model_uuid}.
// Use original speaker names within their engine.
const aivisVoiceTypes = {
  male: new Set([
    "Flow", "Lux", "M1", "M2", "MarkN", "RakumaYue", "TANAKA", "fumifumi", "kokuren_3rd",
    "kokuren_voice", "natto-z", "yukyu", "すきやき馬太郎", "にせ", "はきみて れく(瞭魅推 れく)",
    "ろてじん（匿名インタビュー風）", "ろてじん（長老ボイス）", "宗周定昌", "澤原 玄二郎", "猩々博士 (雑談ボイス)", "立神ケイ", "結亜ナル",
    "蒼月ハヤテ", "観測症", "銀芽(ぎんが)", "阿井田 茂"
  ]),
  female: new Set([
    "AI Maid K1-3486", "AI Maid K2-3481", "AI Maid K2-3481 Multilingual", "Amene Lila",
    "F1", "F2", "morioki", "zonoko", "かりん(現実20代女子AIボイチェン@リアボVC公式モデル)",
    "さつき(現実20代女子AIボイチェン@リアボVC公式モデル)", "すみれ(現実20代女子AIボイチェン@リアボVC公式モデル)",
    "ほのか(~現実20代女子AIボイチェン~リアボVC公式モデル)", "まい", "まお", "みちのくあいり",
    "もえ(現実20代女子AIボイチェン@リアボVC公式モデル)", "るな", "れな(現実20代女子AIボイチェン@リアボVC公式モデル)",
    "わかな(現実20代女子AIボイチェン@リアボVC公式モデル)", "コハク", "リダ / Lida（感情表現モデル）", "七日週_T2モデル", "中2",
    "凛音エル", "地良谷詩_T3モデル", "夢咲舞空_T3モデル", "大日椛_T2モデル", "木角空_T2モデル", "桜音", "梅𡵅弓哥_T3モデル",
    "楽町音穏_T3モデル", "水巻咲_T2モデル", "火山夢_T2モデル", "矢月舞_T2モデル", "花音", "葉土此_T2モデル", "蝶舞和香_T3モデル",
    "金苗(かなえ)", "雪降白華_T3モデル", "騾馬原杏_T3モデル", "鰻川叶恵_T3モデル", "黄金笑_T2モデル"
  ])
};

// VOICEVOX product descriptions, character profiles and named speaking styles.
// The model name alone does not identify every voice type.
const voicevoxVoiceTypes = {
  male: new Set([
    "玄野武宏", "白上虎太郎", "青山龍星", "剣崎雌雄", "ちび式じい", "†聖騎士 紅桜†", "雀松朱司", "麒ヶ島宗麟", "離途", "黒沢冴白"
  ]),
  female: new Set([
    "四国めたん", "春日部つむぎ", "雨晴はう", "冥鳴ひまり", "九州そら", "もち子さん", "WhiteCUL", "No.7", "櫻歌ミコ",
    "小夜/SAYO", "ナースロボ＿タイプＴ", "春歌ナナ", "中国うさぎ", "あいえるたん", "満別花丸", "琴詠ニア", "中部つるぎ",
    "ユーレイちゃん", "東北ずん子", "東北きりたん", "東北イタコ", "夜語トバリ", "暁記ミタマ", "里石ユカ"
  ])
};

function voiceGender(engineId, rawName, displayName, style) {
  if (engineId === 'nemo') {
    if (/^男(?:声|性)[0-9]+$/.test(rawName.normalize('NFKC'))) return '男声';
    if (/^女(?:声|性)[0-9]+$/.test(rawName.normalize('NFKC'))) return '女声';
  }
  if (engineId === 'kokoro') {
    if (rawName.startsWith('jm_')) return '男声';
    if (rawName.startsWith('jf_')) return '女声';
  }
  if (engineId === 'voicevox') {
    if (rawName === '満別花丸' && style?.id === 73) return '男声';
    if (rawName === '後鬼' && [27, 87].includes(style?.id)) return '女声';
  }
  const voiceTypes = engineId === 'aivis' ? aivisVoiceTypes :
    engineId === 'voicevox' ? voicevoxVoiceTypes : undefined;
  if (voiceTypes?.male.has(rawName)) return '男声';
  if (voiceTypes?.female.has(rawName)) return '女声';
  return '未标注';
}
