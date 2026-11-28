// Publisher terms reviewed 2026-11-27. Match installed speaker UUID, revision and style.
const voicePolicies = {
  "voicevox": {
    "1a17ca16-7ee5-4ea5-b191-2f02ace24d21": {
      "styles": [
        21
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:剣崎雌雄",
      "terms": "https://frontier.creatia.cc/fanclubs/413/posts/4507",
      "note": "禁止违法、诈欺、骚扰、特定社会政治主张或运动招募、故意传播错误医疗信息等。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "7ffcb7ce-00ec-4bdc-82cd-45a8889e43ff": {
      "styles": [
        0,
        2,
        4,
        6,
        36,
        37
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:四国めたん",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "388f246b-8c41-4ac1-8e2d-5d79f3ff56d9": {
      "styles": [
        1,
        3,
        5,
        7,
        22,
        38,
        75,
        76
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:ずんだもん",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "3474ee95-c274-47f9-aa1a-8322163d96f1": {
      "styles": [
        10
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:雨晴はう",
      "terms": "https://amehau.com/rules/amehare-hau-rule",
      "note": "须用 VOICEVOX 直接生成，标注引擎。保留完整角色署名。禁止 R18、故意传播医疗错误、侵权和条款所列宣传、骚扰等。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "8eaad775-3119-417e-8cf4-2a10bfd592c8": {
      "styles": [
        14
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:冥鳴ひまり",
      "terms": "https://www.meimeihimari.com/terms-of-use",
      "note": "署名。遵守公共秩序，不得损害第三方或用于特定思想、团体相关行为。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "481fb609-6446-4870-9f46-90c4dd623403": {
      "styles": [
        15,
        16,
        17,
        18,
        19
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:九州そら",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "b1a81618-b27b-40d2-b0ea-27a9ad408c4b": {
      "styles": [
        9,
        65
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:波音リツ",
      "terms": "https://www.canon-voice.com/terms/",
      "note": "使用实际合成的声音，遵守引擎条款和法律；插图另有条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "1f18ffc3-47ea-4ce0-9829-0576d03a7ec8": {
      "styles": [
        61,
        62,
        63,
        64
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:中国うさぎ",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "468b8e94-9da4-4f7a-8715-a22a48844f9e": {
      "styles": [
        42
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:ちび式じい",
      "terms": "https://docs.google.com/presentation/d/1AcD8zXkfzKFf2ertHwWRwJuQXjNnijMxhz7AJzEkaI4",
      "note": "禁止 R18/R18G、虐待、歧视、诽谤、特定思想、政治或宗教主张等；机器学习另需联系。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "0693554c-338e-4790-8982-b9c6d476dc69": {
      "styles": [
        43,
        44,
        45
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:櫻歌ミコ",
      "terms": "https://voicevox35miko.studio.site/rule",
      "note": "须署名。禁止诽谤、支持或批评特定现实政治或宗教、犯罪、投资金融等信息商材。按需新生成，不转售第三方已有录音。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "ba5d2428-f7e0-4c20-ac41-9dd56e9178b4": {
      "styles": [
        54
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:春歌ナナ",
      "terms": "https://nanahira.jp/haruka_nana/guideline.html",
      "note": "使用 VOICEVOX:春歌ナナ。勿署为声优本人、冒称官方、参与特定思想团体或侵权。商业歌唱另需事先联系。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "dda44ade-5f9c-4a3a-9d2c-2a976c7476d9": {
      "styles": [
        68
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:あいえるたん",
      "terms": "https://infiniteloop.co.jp/special/iltan/terms/",
      "note": "须署名。禁止政治、宗教、思想宣传、侵权、恶意贬损和冒称官方；权利人要求避免成人内容。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "287aa49f-e56b-4530-a469-855776c84a8d": {
      "styles": [
        69,
        70,
        71,
        72,
        73
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:満別花丸",
      "terms": "https://100hanamaru.wixsite.com/manbetsu-hanamaru/rule",
      "note": "须署名。禁止恶意加工、极端褒贬政党或政治人物、侵害他人及冒称官方。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "a8cc6d22-aad0-4ab8-bf1e-2f843924164a": {
      "styles": [
        46
      ],
      "version": "0.16.1",
      "credit": "VOICEVOX:小夜/SAYO",
      "terms": "https://316soramegu.wixsite.com/sayo-official/guideline",
      "note": "须向使用者传递署名义务。禁止诽谤侵权、助长犯罪及严重损害形象；本结论仅涵盖声音。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "4614a7de-9829-465d-9791-97eb8a5f9b86": {
      "styles": [
        94,
        95,
        96,
        97,
        98
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:中部つるぎ",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "3b91e034-e028-4acb-a08d-fbdcd207ea63": {
      "styles": [
        99,
        101
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:離途",
      "terms": "https://litmus9.com/voicebank#rules",
      "note": "须署名。禁止音声机器学习、政治宗教表达和公开露骨成人内容；企业使用角色设计或设定需另获许可。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "80802b2d-8c75-4429-978b-515105017010": {
      "styles": [
        107
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:東北ずん子",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "1bd6b32b-d650-4072-bbe5-1d0ef4aaa28b": {
      "styles": [
        108
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:東北きりたん",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "ab4c31a3-8769-422a-b412-708f5ae637e8": {
      "styles": [
        109
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:東北イタコ",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "3be49e15-34bb-48a0-9e2f-9b80c96e9905": {
      "styles": [
        113,
        114,
        115,
        116,
        117
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:あんこもん",
      "terms": "https://zunko.jp/con_ongen_kiyaku.html",
      "note": "网站介绍页与成片或视频说明分别署名。不得用于政治、宗教、针对个人或团体的批评或声援、信息商材及其广告、故意误导、指定风俗营业或反社会势力。另行使用角色插图须看插图条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "d3be2066-205b-47f6-8818-1d93a9ca9cef": {
      "styles": [
        118,
        119,
        120,
        121
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:夜語トバリ",
      "terms": "https://yogataritobari.studio.site/#rules",
      "note": "不展示或售卖角色美术、设定或以角色身份进行商业活动。项目方规定法人或营利使用角色另须咨询。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "aca7de06-9ff9-49a3-9f08-9d3bc19689e5": {
      "styles": [
        122,
        123,
        124,
        125
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX:暁記ミタマ",
      "terms": "https://yogataritobari.studio.site/#rules",
      "note": "不展示或售卖角色美术、设定或以角色身份进行商业活动。项目方规定法人或营利使用角色另须咨询。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "0d1745d9-ba28-4bf1-b792-3e670ee980ee": {
      "styles": [
        127
      ],
      "version": "0.17.1",
      "credit": "VOICEVOX:ブイブイ・コバコ",
      "terms": "https://vv-cobaco.com/terms",
      "note": "禁止政治宗教、信息商材、故意虚假误导、反社会及犯罪等。成片署名、遵守全部条款，并向再分发对象传递条款。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    }
  },
  "nemo": {
    "7ecc7a17-1465-4b22-a3b5-842a110ff55e": {
      "styles": [
        10000
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "2171909e-d2d1-4bbb-aa45-442c12732665": {
      "styles": [
        10001
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "627b3e92-32c5-4c2f-860a-a5553d3d6662": {
      "styles": [
        10002
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "3f98f123-fa9a-4ad0-96ba-2a1bae922433": {
      "styles": [
        10003
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "be15f40d-a95a-4fb3-b298-a59fdd727af1": {
      "styles": [
        10004
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "abccafa5-174f-44d8-b70c-c41eebb3061c": {
      "styles": [
        10005
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "3490c392-30be-44c2-8379-b77df27fa65e": {
      "styles": [
        10006
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "a601bf4a-d986-468d-a394-345f4e1e7ae1": {
      "styles": [
        10007
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    },
    "69f71ba4-1c36-406d-a693-8091d60fa952": {
      "styles": [
        10008
      ],
      "version": "0.17.0",
      "credit": "VOICEVOX Nemo",
      "terms": "https://voicevox.hiroshiba.jp/nemo/term/",
      "note": "网站与成片署名 VOICEVOX Nemo。禁止机器学习、假冒作者、侵权、助长犯罪及严重损害配音者形象。 使用或转交音频时，请让接收方遵守并继续传递本音色条款。"
    }
  },
  "aivis": {
    "41b7785f-35cc-4089-a360-dd8a63da5e75": {
      "styles": [
        1431611904
      ],
      "version": "1.0.0",
      "model": "e9339137-2ae3-4d41-9394-fb757a7e61e6",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/e9339137-2ae3-4d41-9394-fb757a7e61e6",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "561e4e59-3bc9-4726-9028-44a3c12a6f1d": {
      "styles": [
        1310138976,
        1310138977,
        1310138978,
        1310138979,
        1310138980,
        1310138981,
        1310138982
      ],
      "version": "1.0.0",
      "model": "47e53151-a378-46f3-abee-ce13aa07feb1",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/47e53151-a378-46f3-abee-ce13aa07feb1",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "b1ca560f-f212-4e67-ab7d-0a4f5afb75a8": {
      "styles": [
        1325133120
      ],
      "version": "1.0.0",
      "model": "a670e6b8-0852-45b2-8704-1bc9862f2fe6",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/a670e6b8-0852-45b2-8704-1bc9862f2fe6",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "bf56410a-d8e6-430d-a477-f789e16206d3": {
      "styles": [
        1937616896
      ],
      "version": "1.0.0",
      "model": "6d11c6c2-f4a4-4435-887e-23dd60f8b8dd",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/6d11c6c2-f4a4-4435-887e-23dd60f8b8dd",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "aa63d66e-92fe-499e-9e0d-15dad4a61d0d": {
      "styles": [
        345585728
      ],
      "version": "1.0.0",
      "model": "4f281e78-eba6-495a-8e50-5c322d02b5b1",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/4f281e78-eba6-495a-8e50-5c322d02b5b1",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "396a746d-742f-4e43-b722-1182a7fab9af": {
      "styles": [
        497929760
      ],
      "version": "1.0.0",
      "model": "baaae3c0-7b22-4605-8ba5-80c959b41a48",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/baaae3c0-7b22-4605-8ba5-80c959b41a48",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "91e8582b-daf8-4eb8-9d34-7cffae50d93f": {
      "styles": [
        376644064
      ],
      "version": "1.0.0",
      "model": "3328da9a-8124-4619-a853-f7fc2f37889f",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/3328da9a-8124-4619-a853-f7fc2f37889f",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "5680ac39-43c9-487a-bc3e-018c0d29cc38": {
      "styles": [
        1878365376,
        1878365377,
        1878365378,
        1878365379
      ],
      "version": "1.1.0",
      "model": "22e8ed77-94fe-4ef2-871f-a86f94e9a579",
      "credit": "AivisSpeech: コハク（可选）",
      "terms": "https://hub.aivis-project.com/aivm-models/22e8ed77-94fe-4ef2-871f-a86f94e9a579",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "754d769b-7128-4172-964e-b10945d55e39": {
      "styles": [
        606865152
      ],
      "version": "1.0.0",
      "model": "71e72188-2726-4739-9aa9-39567396fb2a",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/71e72188-2726-4739-9aa9-39567396fb2a",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "452fee2b-d102-4053-bccd-c0f8c265c147": {
      "styles": [
        391794336
      ],
      "version": "1.0.0",
      "model": "696c98a2-c0b7-4fe7-8cf2-c7e9b8a9bd82",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/696c98a2-c0b7-4fe7-8cf2-c7e9b8a9bd82",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "27dce2b7-b033-4b82-a722-d18ddba66d94": {
      "styles": [
        604166016
      ],
      "version": "1.0.0",
      "model": "9107b8b6-1ed1-43f5-bebe-0de4df4d229d",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/9107b8b6-1ed1-43f5-bebe-0de4df4d229d",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "d2c99ca6-73e5-486c-994e-ee0ce2d74928": {
      "styles": [
        1388823424,
        1388823425,
        1388823426,
        1388823427,
        1388823428
      ],
      "version": "1.0.0",
      "model": "f5017410-fbb5-49e1-97cb-e785f42e15f5",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/f5017410-fbb5-49e1-97cb-e785f42e15f5",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "e756b8e4-b606-4e15-99b1-3f9c6a1b2317": {
      "styles": [
        888753760,
        888753761,
        888753762,
        888753763,
        888753764,
        888753765
      ],
      "version": "1.2.0",
      "model": "a59cb814-0083-4369-8542-f51a29e72af7",
      "credit": "AivisSpeech: まお（可选）",
      "terms": "https://hub.aivis-project.com/aivm-models/a59cb814-0083-4369-8542-f51a29e72af7",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "05df32d1-1c20-48d3-860d-83310004e046": {
      "styles": [
        808373280,
        808373281,
        808373282,
        808373283,
        808373284
      ],
      "version": "1.0.0",
      "model": "59f96896-64d2-4378-830a-4d5feb3d81aa",
      "credit": "声は(x.com/dopoiro)のAI",
      "terms": "https://hub.aivis-project.com/aivm-models/59f96896-64d2-4378-830a-4d5feb3d81aa",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "8e2dfde9-a155-4bd8-b451-80832ad5e8ac": {
      "styles": [
        1599412416,
        1599412417,
        1599412418,
        1599412419,
        1599412420
      ],
      "version": "1.0.0",
      "model": "7fc08a41-b64d-456d-8b22-8e1284674775",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/7fc08a41-b64d-456d-8b22-8e1284674775",
      "note": "此模型以 CC0 发布。"
    },
    "917fd52e-3941-4fc8-a3d5-dcbe56b73453": {
      "styles": [
        893625024,
        893625030,
        893625025,
        893625029,
        893625027,
        893625031,
        893625026,
        893625028
      ],
      "version": "1.0.0",
      "model": "9f36ec0d-8dac-42dc-aff4-149c5f99faad",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/9f36ec0d-8dac-42dc-aff4-149c5f99faad",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "6dd8366d-b928-4d60-ac41-b3010c85c08e": {
      "styles": [
        5306848
      ],
      "version": "1.0.0",
      "model": "70a875a9-feae-41e6-a586-8cf9e47c6c0b",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/70a875a9-feae-41e6-a586-8cf9e47c6c0b",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "accf08c8-0237-485f-98af-20b71cf2121b": {
      "styles": [
        2029042368,
        2029042369,
        2029042370,
        2029042371,
        2029042372
      ],
      "version": "1.0.0",
      "model": "2e1fdde8-d089-42d7-b64f-cf89952b1bdc",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/2e1fdde8-d089-42d7-b64f-cf89952b1bdc",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "6c831a4b-a90c-4a88-9083-b473c25f69ec": {
      "styles": [
        1368642336,
        1368642337,
        1368642338,
        1368642339,
        1368642340,
        1368642341,
        1368642342
      ],
      "version": "1.0.0",
      "model": "d1a7446f-230d-4077-afdf-923eddabe53c",
      "credit": "JVNV Corpus / jvnv-M2-jp · litagin · CC BY-SA 4.0",
      "terms": "https://hub.aivis-project.com/aivm-models/d1a7446f-230d-4077-afdf-923eddabe53c",
      "note": "分享模型或其改编作品时须保留来源、许可和改动说明，并按相同许可分享改编。"
    },
    "2b2e89ff-5d39-451f-b423-84593a2d00ab": {
      "styles": [
        13055520,
        13055521,
        13055522
      ],
      "version": "1.0.0",
      "model": "55696911-05cb-4cd2-bdb9-dbc8bfe6e5c7",
      "credit": "Tαkoe:AivisSpeech:水巻咲",
      "terms": "https://hub.aivis-project.com/aivm-models/55696911-05cb-4cd2-bdb9-dbc8bfe6e5c7",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "cd579970-cee7-45cd-935e-7b7ee4f505e7": {
      "styles": [
        2110072448,
        2110072449,
        2110072450,
        2110072451,
        2110072452
      ],
      "version": "1.0.0",
      "model": "18972473-ca36-4e06-a33a-5cc14adba0c4",
      "credit": "声は(x.com/dopoiro)のAI",
      "terms": "https://hub.aivis-project.com/aivm-models/18972473-ca36-4e06-a33a-5cc14adba0c4",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "90cda0f9-97e6-4d10-85a6-d9d0374832dc": {
      "styles": [
        2127129216,
        2127129217,
        2127129218
      ],
      "version": "1.0.0",
      "model": "fb04b883-13cb-40ef-b0ea-fad060a408e8",
      "credit": "Tαkoe:AivisSpeech:大日椛",
      "terms": "https://hub.aivis-project.com/aivm-models/fb04b883-13cb-40ef-b0ea-fad060a408e8",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "4fd8d081-a27b-48d1-85a0-4dd0d96a894c": {
      "styles": [
        1920374592,
        1920374593,
        1920374594
      ],
      "version": "1.0.0",
      "model": "baa6d55a-d751-49b8-bafb-b3a6555a100c",
      "credit": "Tαkoe:AivisSpeech:七日週",
      "terms": "https://hub.aivis-project.com/aivm-models/baa6d55a-d751-49b8-bafb-b3a6555a100c",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "ef92118d-eda3-49d9-858d-1e9ae4dae714": {
      "styles": [
        1138003200,
        1138003201,
        1138003202,
        1138003203,
        1138003204
      ],
      "version": "1.0.0",
      "model": "f83c385c-829b-40c4-8c11-639027e61636",
      "credit": "声は(x.com/dopoiro)のAI",
      "terms": "https://hub.aivis-project.com/aivm-models/f83c385c-829b-40c4-8c11-639027e61636",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "4a43610f-8ace-4fe2-9541-eb26255f1927": {
      "styles": [
        1929056672,
        1929056673,
        1929056674,
        1929056675,
        1929056676
      ],
      "version": "1.0.0",
      "model": "b1b8072f-809f-4c6d-9ba1-2ca94d9c3663",
      "credit": "声は(x.com/dopoiro)のAI",
      "terms": "https://hub.aivis-project.com/aivm-models/b1b8072f-809f-4c6d-9ba1-2ca94d9c3663",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "156e8b6a-1d50-4d28-b257-4e331ec992fb": {
      "styles": [
        1275216064
      ],
      "version": "1.0.0",
      "model": "ed47c952-c253-405e-adba-1172399816a1",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/ed47c952-c253-405e-adba-1172399816a1",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "82dbce8e-d0cf-49d0-8fd6-090b823fff2c": {
      "styles": [
        1805828384
      ],
      "version": "1.0.0",
      "model": "80fe2db4-5891-4550-a3f3-dff9a91c0946",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/80fe2db4-5891-4550-a3f3-dff9a91c0946",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "161ab385-07a5-4dd6-a045-5b0f21dfd9ec": {
      "styles": [
        1935723904,
        1935723905,
        1935723906,
        1935723907,
        1935723908
      ],
      "version": "1.0.0",
      "model": "21d8d535-f206-462d-a3bb-05f8252dede7",
      "credit": "声は(x.com/dopoiro)のAI",
      "terms": "https://hub.aivis-project.com/aivm-models/21d8d535-f206-462d-a3bb-05f8252dede7",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "47ddff3b-10b4-48e8-8d5d-692461fa7f96": {
      "styles": [
        113804960,
        113804961,
        113804962,
        113804963,
        113804964
      ],
      "version": "1.0.0",
      "model": "9a7feb22-b6f3-4f79-92d9-26849e063fa1",
      "credit": "声は(x.com/dopoiro)のAI",
      "terms": "https://hub.aivis-project.com/aivm-models/9a7feb22-b6f3-4f79-92d9-26849e063fa1",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "d1597f96-c12c-4349-9c0e-2342559f30a7": {
      "styles": [
        2031733024
      ],
      "version": "0.2.0",
      "model": "3dabea2b-cc10-41da-955b-4618ce84e716",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/3dabea2b-cc10-41da-955b-4618ce84e716",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "1a68e74d-ffcd-4b80-aaf1-da2890fda95c": {
      "styles": [
        680714720,
        680714721,
        680714722
      ],
      "version": "1.0.0",
      "model": "d0471c7d-3adc-4c99-b7b7-0e91c4d9d96f",
      "credit": "Tαkoe:AivisSpeech:木角空",
      "terms": "https://hub.aivis-project.com/aivm-models/d0471c7d-3adc-4c99-b7b7-0e91c4d9d96f",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "b01070b1-7243-4d5b-825f-a56ab2eb2bc2": {
      "styles": [
        1717361472,
        1717361478,
        1717361473,
        1717361474,
        1717361476,
        1717361475,
        1717361477
      ],
      "version": "1.0.0",
      "model": "1b2830f4-8cf1-4184-a0d9-3a1bace3a844",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/1b2830f4-8cf1-4184-a0d9-3a1bace3a844",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "e7b467ab-3947-4876-892f-fea9a75fd9e4": {
      "styles": [
        1628969216,
        1628969217,
        1628969218,
        1628969219,
        1628969220
      ],
      "version": "1.0.0",
      "model": "470a41e2-863f-4bf2-8a20-bf7cde0d8f7b",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/470a41e2-863f-4bf2-8a20-bf7cde0d8f7b",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "a82fc628-f166-427f-b568-4c4f94921629": {
      "styles": [
        593129376
      ],
      "version": "1.0.0",
      "model": "eefe1fbd-d15a-49ae-bc83-fc4aaad680e1",
      "credit": "AivisSpeech: 蒼月ハヤテ",
      "terms": "https://hub.aivis-project.com/aivm-models/eefe1fbd-d15a-49ae-bc83-fc4aaad680e1",
      "note": "请在视频说明中署名，并遵守发布方的内容限制。"
    },
    "28d5b66f-b62a-4bf4-868f-1782db0453b7": {
      "styles": [
        1618811328,
        1618811329,
        1618811330
      ],
      "version": "1.0.0",
      "model": "734c12b6-eaf2-4dbd-8596-8663c72d2afa",
      "credit": "Tαkoe:AivisSpeech:黄金笑",
      "terms": "https://hub.aivis-project.com/aivm-models/734c12b6-eaf2-4dbd-8596-8663c72d2afa",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "b2af8d8a-1204-44d1-8aa1-da2bb0c41e2c": {
      "styles": [
        2101508512,
        2101508513,
        2101508514
      ],
      "version": "1.0.0",
      "model": "f13c2ec8-1069-403f-a23e-503b3a270c57",
      "credit": "Tαkoe:AivisSpeech:矢月舞",
      "terms": "https://hub.aivis-project.com/aivm-models/f13c2ec8-1069-403f-a23e-503b3a270c57",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "0bdd27c6-4b80-4f0f-a8b3-7a603e317f45": {
      "styles": [
        1099751712
      ],
      "version": "1.0.0",
      "model": "1f04a608-916c-4d9e-bf6e-b9da5c176f85",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/1f04a608-916c-4d9e-bf6e-b9da5c176f85",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "a8e3a11e-82ee-4ad9-925d-bdf6c2c2e43c": {
      "styles": [
        1670137088,
        1670137089,
        1670137090,
        1670137091,
        1670137092,
        1670137093,
        1670137094
      ],
      "version": "1.0.0",
      "model": "25b39db7-5757-47ef-9fe4-2b7aff328a18",
      "credit": "JVNV Corpus / jvnv-F2-jp · litagin · CC BY-SA 4.0",
      "terms": "https://hub.aivis-project.com/aivm-models/25b39db7-5757-47ef-9fe4-2b7aff328a18",
      "note": "分享模型或其改编作品时须保留来源、许可和改动说明，并按相同许可分享改编。"
    },
    "395156b7-f67a-400c-a2d7-887ff0f04881": {
      "styles": [
        135718976
      ],
      "version": "1.0.0",
      "model": "0e8ea44c-d904-467d-a0e6-81d52b1db098",
      "credit": "Tαkoe:AivisSpeech:楽町音穏",
      "terms": "https://hub.aivis-project.com/aivm-models/0e8ea44c-d904-467d-a0e6-81d52b1db098",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "91da0c59-3207-43d6-8d08-775376a46a7e": {
      "styles": [
        1349521248,
        1349521249,
        1349521250,
        1349521251,
        1349521252,
        1349521253,
        1349521254,
        1349521255,
        1349521256,
        1349521257
      ],
      "version": "1.0.0",
      "model": "446d2053-14ca-4b68-897c-380faf555b59",
      "credit": "リダ / https://youtube.com/channel/UC2tX473Zo09ZCnhAUNdAvjA/join",
      "terms": "https://hub.aivis-project.com/aivm-models/446d2053-14ca-4b68-897c-380faf555b59",
      "note": "作品署名须包含角色名及上面的网址。禁止暴力、性内容及用作训练素材。"
    },
    "95a51a15-2522-4efc-ae8f-604200b5205d": {
      "styles": [
        676340768,
        676340769,
        676340770
      ],
      "version": "1.0.0",
      "model": "d200a39c-7c0f-4e03-a947-b3f0cb8d3d6b",
      "credit": "Tαkoe:AivisSpeech:葉土此",
      "terms": "https://hub.aivis-project.com/aivm-models/d200a39c-7c0f-4e03-a947-b3f0cb8d3d6b",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "d60b4ea8-dc91-4b9f-99df-2a9fd480db6c": {
      "styles": [
        1236214272,
        1236214273,
        1236214274,
        1236214275,
        1236214276,
        1236214277,
        1236214278
      ],
      "version": "1.0.0",
      "model": "6acf95e8-11a9-414e-aa9c-6dbebf9113ca",
      "credit": "JVNV Corpus / jvnv-F1-jp · litagin · CC BY-SA 4.0",
      "terms": "https://hub.aivis-project.com/aivm-models/6acf95e8-11a9-414e-aa9c-6dbebf9113ca",
      "note": "分享模型或其改编作品时须保留来源、许可和改动说明，并按相同许可分享改编。"
    },
    "19e91754-a8c9-43db-bfee-8a0f291b8b95": {
      "styles": [
        1198445376,
        1198445377,
        1198445378
      ],
      "version": "1.0.0",
      "model": "e4ee047d-3af4-4936-90eb-29a3c9104709",
      "credit": "Tαkoe:AivisSpeech:火山夢",
      "terms": "https://hub.aivis-project.com/aivm-models/e4ee047d-3af4-4936-90eb-29a3c9104709",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "17ebb4a5-0bac-4448-a959-3eb653fddad6": {
      "styles": [
        1143949696
      ],
      "version": "0.0.1",
      "model": "00f29eb2-e12b-4f64-a5e8-4188be62de33",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/00f29eb2-e12b-4f64-a5e8-4188be62de33",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "ab46e64f-958a-486d-a853-997e14b9cb0a": {
      "styles": [
        87094656
      ],
      "version": "1.0.0",
      "model": "b2bee8fc-3f65-4c99-9607-a1075a10066b",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/b2bee8fc-3f65-4c99-9607-a1075a10066b",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "e824adad-993c-4d2f-8415-0f551ccbe548": {
      "styles": [
        2051283136,
        2051283137,
        2051283138,
        2051283139,
        2051283140,
        2051283141,
        2051283142
      ],
      "version": "1.0.0",
      "model": "d7255c2c-ddd0-425a-808c-662cd94c7f41",
      "credit": "JVNV Corpus / jvnv-M1-jp · litagin · CC BY-SA 4.0",
      "terms": "https://hub.aivis-project.com/aivm-models/d7255c2c-ddd0-425a-808c-662cd94c7f41",
      "note": "分享模型或其改编作品时须保留来源、许可和改动说明，并按相同许可分享改编。"
    },
    "36b7ef13-5026-4a17-9786-8e3bbde90966": {
      "styles": [
        699759744
      ],
      "version": "1.0.0",
      "model": "33090ea6-7696-491b-afb9-86fdbc4c2e51",
      "credit": "Tαkoe:AivisSpeech:鰻川叶恵",
      "terms": "https://hub.aivis-project.com/aivm-models/33090ea6-7696-491b-afb9-86fdbc4c2e51",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "fc8364e0-e1c2-4197-b475-58f5e9de143f": {
      "styles": [
        39609888
      ],
      "version": "1.0.0",
      "model": "37e49039-522f-4608-b8d6-fc6716ada80e",
      "credit": "Tαkoe:AivisSpeech:雪降白華",
      "terms": "https://hub.aivis-project.com/aivm-models/37e49039-522f-4608-b8d6-fc6716ada80e",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "25290b2e-1dfc-48b2-bdc7-15477741634b": {
      "styles": [
        1948846464
      ],
      "version": "1.0.0",
      "model": "01a7121c-a96f-4809-8925-f5f7359be09e",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/01a7121c-a96f-4809-8925-f5f7359be09e",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "9ed8b022-4aa1-4fc2-a09e-1a24e8185a41": {
      "styles": [
        1199763808
      ],
      "version": "1.0.0",
      "model": "9badaf1f-f664-47de-9754-51ad6936d693",
      "credit": "Tαkoe:AivisSpeech:地良谷詩",
      "terms": "https://hub.aivis-project.com/aivm-models/9badaf1f-f664-47de-9754-51ad6936d693",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "aff97ba9-4f94-46b4-b70a-363384e219ff": {
      "styles": [
        1038680256,
        1038680257,
        1038680258,
        1038680259,
        1038680260
      ],
      "version": "1.0.0",
      "model": "2ff1c526-27d4-4eeb-b069-4207ae5fe259",
      "credit": "声は(x.com/dopoiro)のAI",
      "terms": "https://hub.aivis-project.com/aivm-models/2ff1c526-27d4-4eeb-b069-4207ae5fe259",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "85b2dcbf-4f02-4baf-ab25-36b064c94027": {
      "styles": [
        2038305536
      ],
      "version": "1.0.0",
      "model": "9f0d1fba-3acd-439a-8446-ea94e8ca6985",
      "credit": "Tαkoe:AivisSpeech:騾馬原杏",
      "terms": "https://hub.aivis-project.com/aivm-models/9f0d1fba-3acd-439a-8446-ea94e8ca6985",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "528f4355-e294-4b9d-b990-1b61d554447c": {
      "styles": [
        1803308288
      ],
      "version": "1.0.0",
      "model": "53c4bdca-992e-4289-8cf7-1338b11eb567",
      "credit": "Tαkoe:AivisSpeech:夢咲舞空",
      "terms": "https://hub.aivis-project.com/aivm-models/53c4bdca-992e-4289-8cf7-1338b11eb567",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "75448b2c-f5ab-4703-864f-517d0b4cad8d": {
      "styles": [
        823549984
      ],
      "version": "0.2.0",
      "model": "b79c40e4-8a5e-4f20-802c-2c0eba2f0983",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/b79c40e4-8a5e-4f20-802c-2c0eba2f0983",
      "note": "此模型以 CC0 发布。"
    },
    "7a078d70-4c5d-454f-8cf1-78a8242f3900": {
      "styles": [
        1440494656
      ],
      "version": "1.1.0",
      "model": "70ad7e84-6a10-48d6-8f9a-8dac4bba3c0b",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/70ad7e84-6a10-48d6-8f9a-8dac4bba3c0b",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "38d7216c-e595-4d8f-b06c-1fc376e47c0a": {
      "styles": [
        1069147200
      ],
      "version": "1.0.0",
      "model": "3bef4d35-124e-4ddd-93d3-75f292732195",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/3bef4d35-124e-4ddd-93d3-75f292732195",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "5429b1bc-976f-4fd1-b4c0-bdfb65af17be": {
      "styles": [
        1159744352
      ],
      "version": "1.0.0",
      "model": "1f677b65-741e-4ba4-b029-d5525deb82b8",
      "credit": "Tαkoe:AivisSpeech:梅𡵅弓哥",
      "terms": "https://hub.aivis-project.com/aivm-models/1f677b65-741e-4ba4-b029-d5525deb82b8",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "2b648100-e017-4c09-ad4a-c7a6b836e573": {
      "styles": [
        1065379648
      ],
      "version": "1.0.0",
      "model": "ddbea2e2-e51f-48da-ace1-197b2c6a77bb",
      "credit": "音声モデル：Amene Lila",
      "terms": "https://hub.aivis-project.com/aivm-models/ddbea2e2-e51f-48da-ace1-197b2c6a77bb",
      "note": "请在作品说明中署名。禁止成人内容、冒充本人及虚假营销。"
    },
    "f9cb59f3-d7ec-4c59-8c24-fa24b75a6707": {
      "styles": [
        919589280
      ],
      "version": "1.0.0",
      "model": "623d06c8-18b9-48c1-9dab-e402d26ee68e",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/623d06c8-18b9-48c1-9dab-e402d26ee68e",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "7bcfc63e-df0b-45ae-8667-54c94b146508": {
      "styles": [
        853111968,
        853111969,
        853111970
      ],
      "version": "1.0.0",
      "model": "7ac45cff-1e2f-4545-91bb-e7b2cc67649b",
      "credit": "Tαkoe:AivisSpeech:蝶舞和香",
      "terms": "https://hub.aivis-project.com/aivm-models/7ac45cff-1e2f-4545-91bb-e7b2cc67649b",
      "note": "请在作品中保留完整署名。禁止赌博及宗教宣传。"
    },
    "73677541-d960-43c9-a5e8-b22123b7c8fc": {
      "styles": [
        436195520,
        436195521,
        436195522,
        436195523
      ],
      "version": "1.0.1",
      "model": "ed0f793d-786c-4fde-8561-e8bbac7bfe1d",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/ed0f793d-786c-4fde-8561-e8bbac7bfe1d",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "98ea47e4-8b72-4edb-bcae-1a068a47a00a": {
      "styles": [
        417974880,
        417974881,
        417974882,
        417974883,
        417974884,
        417974885
      ],
      "version": "1.0.0",
      "model": "e40d5b99-8cde-4442-a45b-0ebec9167506",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/e40d5b99-8cde-4442-a45b-0ebec9167506",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "da71fff3-3a2b-4c61-909e-bc1ee3d7de3a": {
      "styles": [
        1406575360
      ],
      "version": "1.0.0",
      "model": "16d1e9be-9ea2-4c8e-a73e-89b97a003705",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/16d1e9be-9ea2-4c8e-a73e-89b97a003705",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    },
    "a54fff2e-9a33-466b-b56b-526089d5ab2f": {
      "styles": [
        258599616
      ],
      "version": "1.0.1",
      "model": "f79e73ab-3320-473b-8e3f-713c30c39ed1",
      "credit": "AivisSpeech:MarkN / https://markn2000.com （可选）",
      "terms": "https://hub.aivis-project.com/aivm-models/f79e73ab-3320-473b-8e3f-713c30c39ed1",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。上述为作者建议的署名。"
    },
    "c99b650e-4d24-4528-a7a3-6d0f9692f839": {
      "styles": [
        1141110496
      ],
      "version": "1.0.0",
      "model": "f493ab6c-1ffa-4534-9bbd-2ba398f17cd5",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/f493ab6c-1ffa-4534-9bbd-2ba398f17cd5",
      "note": "此模型以 CC0 发布。"
    },
    "0c89b202-a4d6-4e42-93cc-38f1d2f09c77": {
      "styles": [
        1566366592
      ],
      "version": "1.0.0",
      "model": "0c032c2d-272a-4030-a75c-74dc6f7662ad",
      "credit": "",
      "terms": "https://hub.aivis-project.com/aivm-models/0c032c2d-272a-4030-a75c-74dc6f7662ad",
      "note": "根据 ACML 1.0 使用。禁止冒充本人、诽谤、虚假广告等用途。"
    }
  },
  "kokoro": {
    "8c88827b-1d15-5c76-bf25-3359bd50d728": {
      "styles": [
        0
      ],
      "credit": "",
      "terms": "https://huggingface.co/hexgrad/Kokoro-82M",
      "note": "Kokoro-82M（Apache 2.0）。日语词典采用 The UniDic Consortium 的 UniDic 2.1.2（BSD）。"
    },
    "2d2f7121-8450-595b-891f-7413b61a8fb3": {
      "styles": [
        1
      ],
      "credit": "",
      "terms": "https://huggingface.co/hexgrad/Kokoro-82M",
      "note": "Kokoro-82M（Apache 2.0）。日语词典采用 The UniDic Consortium 的 UniDic 2.1.2（BSD）。"
    },
    "4c612b4a-b2d8-5e18-a965-bb0c6d914667": {
      "styles": [
        2
      ],
      "credit": "",
      "terms": "https://huggingface.co/hexgrad/Kokoro-82M",
      "note": "Kokoro-82M（Apache 2.0）。日语词典采用 The UniDic Consortium 的 UniDic 2.1.2（BSD）。"
    },
    "6199199b-4d4d-5f30-87a7-566920e31e73": {
      "styles": [
        3
      ],
      "credit": "",
      "terms": "https://huggingface.co/hexgrad/Kokoro-82M",
      "note": "Kokoro-82M（Apache 2.0）。日语词典采用 The UniDic Consortium 的 UniDic 2.1.2（BSD）。"
    },
    "c467e8aa-8b6e-5f74-b824-44146d2073c6": {
      "styles": [
        4
      ],
      "credit": "",
      "terms": "https://huggingface.co/hexgrad/Kokoro-82M",
      "note": "Kokoro-82M（Apache 2.0）。日语词典采用 The UniDic Consortium 的 UniDic 2.1.2（BSD）。"
    }
  }
};
export {voicePolicies};
