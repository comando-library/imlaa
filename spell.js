/* محرّك التصحيح الإملائي — قواعد + قايمة كلمات، كله في المتصفح */
(function (g) {
  'use strict';

  /* ---------- قاموس الكلمات ---------- */
  var W = null;
  function dict() {
    if (W) return W;
    W = Object.create(null);
    var raw = g.__WORDS_RAW__ || '';
    var lines = raw.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var s = lines[i], j = s.lastIndexOf(' ');
      if (j < 1) continue;
      W[s.slice(0, j)] = +s.slice(j + 1);
    }
    return W;
  }
  function cnt(w) { var d = dict(); return d[w] || 0; }

  /* كلمات معروفة بس نادرة (خارج أعلى ٢٠ ألف): بنعرفها، ومش بنصحّحها */
  var TAIL = null;
  function tail() {
    if (TAIL) return TAIL;
    TAIL = new Set((g.__KNOWN_TAIL__ || '').split(' '));
    return TAIL;
  }

  var HARAKAT = /[\u064B-\u0655\u0670\u0640]/g;
  function plain(w) { return w.replace(HARAKAT, ''); }

  /* ---------- القواعد بشرح بسيط ---------- */
  var RULES = {
    ta:   { name: 'التاء المربوطة', why: 'آخر الكلمة تاء مربوطة «ة» مش هاء «ه».',
            tip: 'اختبار سريع: لو حطيت بعدها «ـها» أو «ـتين» وظهرت التاء، تبقى «ة».' },
    ha:   { name: 'الهاء في الآخر', why: 'آخر الكلمة هاء «ه» مش تاء مربوطة «ة».',
            tip: 'الهاء هنا حرف من الكلمة نفسها، مش تاء مربوطة.' },
    alef_maqsura: { name: 'الألف المقصورة', why: 'آخرها ألف مقصورة «ى» من غير نقطتين.',
            tip: 'زي «على» و«رمى» و«مستشفى»: الألف اللينة في آخر الكلمة بتتكتب «ى».' },
    ya:   { name: 'الياء في الآخر', why: 'آخرها ياء «ي» بنقطتين، مش ألف مقصورة «ى».',
            tip: 'زي «في» و«الذي» و«التي».' },
    qat:  { name: 'همزة القطع', why: 'أول الكلمة همزة قطع، بتتكتب همزة فوق الألف «أ» أو تحتها «إ»، مش ألف لوحدها.',
            tip: 'همزة الوصل بتتكتب ألف من غير همزة، وبتختفي في النطق لو دخلت عليها «و» أو «ف».' },
    wasl: { name: 'همزة الوصل', why: 'أول الكلمة همزة وصل، بتتكتب ألف من غير همزة (ا) زي «استخدام» و«اجتماع».',
            tip: 'الأفعال اللي على وزن «استفعل» و«افتعل» و«انفعل» همزتها وصل، وكمان «ال» التعريف.' },
    al:   { name: 'همزة بعد «ال»', why: 'بعد «ال» التعريف بتتكتب همزة الكلمة الأصلية، زي «الإسلام» و«الأسرة».',
            tip: 'لو الكلمة نفسها فيها همزة قطع، بتفضل موجودة بعد «ال».' },
    waw:  { name: 'الألف الفارقة', why: 'ده فعل للجمع، وآخره واو الجماعة بتيجي بعدها ألف: «ذهبوا» مش «ذهبو».',
            tip: 'الواو دي واو الجماعة، والألف اللي بعدها بتفرّقها عن «و» العطف.' },
    tanwin: { name: 'التنوين', why: 'الكلمة دي منصوبة ومنوّنة، فبتتكتب بألف بعد التنوين: «شكرًا».',
            tip: 'التنوين بيتكتب على الحرف الأخير، وبعده ألف في حالة الفتح.' },
    hamza_mid: { name: 'الهمزة المتوسطة والمتطرفة', why: 'الهمزة هنا بتتكتب على حرف يناسب أقوى الحركتين.',
            tip: 'الكسرة أقوى من الضمة، والضمة أقوى من الفتحة، والسكون أضعفهم.' },
    hamza_end: { name: 'الهمزة المتطرفة', why: 'الهمزة في آخر الكلمة ليها رسم ثابت بيتحفظ مع الكلمة.',
            tip: 'لو الكلمة بقت «...» بالتاء في وسط الجملة، الهمزة بتفضل زي ما هي.' },
    lam_alef: { name: 'الألف في «لا»', why: 'الكلمة دي فيها «لا» بألف واحدة.', tip: '' },
    word_form: { name: 'رسم الكلمة', why: 'الرسم الأشهر للكلمة مختلف عن المكتوب.', tip: '' },
    an_in: { name: 'إن و أن', why: '«إن» و«أن» الاتنين بهمزة قطع، والفرق بينهم في موقعهم في الجملة.',
            tip: '«إن» في أول الجملة أو بعد القول، و«أن» بعد فعل زي «أريد» و«أعتقد» و«يجب».' },
    unknown: { name: 'كلمة غير معروفة',
            why: 'الكلمة دي مش في قايمة الكلمات، فمش قادر أتأكد منها.',
            tip: 'لو هي كلمة عامية أو اسم علم، عدّيها. ولو فيها حرف ناقص أو زيادة، صلّحها بنفسك.' },
    la_ma: { name: 'لا و ما', why: '«ما» بتنفي الماضي، و«لا» بتنفي الحاضر.',
            tip: '«ما ذهبت» للماضي، و«لا أذهب» للحاضر.' }
  };

  /* ---------- كلمات سليمة بنسيبها في حالها ---------- */
  var PROTECT = new Set(('علي ليلى ليلي يحيى يحيي مصطفى مصطفي سلمى سلمي هدى هدي ندى ندي منى مني نهى نهي ' +
    'رضوى رضوي دعوى دعوي أخرى أخري دنيا عليا قصوى قصوي مستشفى مستشفي كبرى كبري صغرى صغري ' +
    'موسى عيسى بخارى بخاري كسرى أنثى انثي متى حتى لدي لدى الألى إلي عليّ أبى أنى إي آي بنى أيه ' +
    'هذه الله إله اله آله ألا الا إلا آذن أذن إذن ' +
    'بس ليه ازاي إزاي مش مفيش').split(' '));

  /* ---------- لهجة عامية: مش شغل التطبيق ---------- */
  var DIALECT = new Set(('عايز عاوز عايزة عاوزة عايزين حاجة حاجه حاجات كده كدة كدا ليه لية ازاي إزاي ' +
    'مش مفيش فيه فيا عليا عليه فيها بيه إيه ايه شوية شويه دلوقتي دلوقت بتاع بتاعة ' +
    'بتاعي بتاعتك بتاعه بتاعتها بتوع خالص جامد اوي أوي قوي قوى يلا يالا خلاص طيب ماشي ازيك إزيك عامل عاملة ' +
    'دى ده دا دة جى دول ديه اللى اللي ' +
    'معايا معاك معاه معاها معاهم معلش عشان علشان كمان برضو برضه اه أيوه ايوه ' +
    'علشانك عشانك عليك عليكو فين منين ازاي كده كدا كدة حاجات حاجتين ' +
    'هو هي هما انتي انتم هقول هعمل هروح هجيب هاخد هكلم هشوف هقوله هعمله ' +
    'بقول بعمل بروح بجيب باخد بكلم بشوف بيقول بيعمل يبقى تبقى ' +
    'جالي جالك جالك جايالك خليني سيبها بلاش مالوش مالكه ' +
    'يارب ياخي يابني ياااا مفيش مش عارفة عارفه ' +
    'كتير اروح تروح نروح يروح هروح لسه لسا بقى بقه عادي عادية تمام شوف خد هات تعالى ياريت ' +
    'كفاية زيادة حلو حلوة ماما بابا اخويا اختي صحبي صاحبي ولاد عيال ' +
    'اكلم هكلم اجيب هجيب انزل اطلع اقعد قعدت صحيت خلص خلصت فاضل فاضية ' +
    'عاوزة عايزين محتاجة محتاجين').split(' '));

  /* أسماء أعلام شائعة: مش بنعلّم عليها */
  var NAMES = new Set(('محمد احمد أحمد محمود مصطفى علي حسن حسين ابراهيم إبراهيم يوسف عمر خالد سعيد طارق ' +
    'هشام كريم سارة سلمى مريم نور هبة رنا ياسمين فاطمة عائشة خديجة زينب سعاد منال ايمان إيمان ' +
    'شيماء اسماء أسماء دعاء نادية سامي رمضان عبدالله عبدالرحمن طه ياسر وليد شريف عمرو عماد هاني ' +
    'ايمن أيمن اسامة أسامة بلال زياد جمال صابر فتحي منصور نبيل سيد رجب مجدي محسن يسري ' +
    'اسراء إسراء اية آية ندى نهى منى هدى سمر رحاب امل أمل بسمة شروق امنية أمنية').split(' '));

  /* ---------- قاموس الأخطاء الشائعة ---------- */
  var LEX = Object.create(null);
  function lex(keys, fix, rule, note) {
    for (var i = 0; i < keys.length; i++) LEX[keys[i]] = { fix: fix, rule: rule, note: note || '' };
  }
  /* همزات */
  lex(['مسؤل', 'مسئول'], 'مسؤول', 'hamza_mid', 'الهمزة المتوسطة على واو لأن الضمة أقوى من الكسرة.');
  lex(['شئون', 'شؤن'], 'شؤون', 'hamza_mid', 'الهمزة المتوسطة على واو.');
  lex(['مسئلة', 'مسالة'], 'مسألة', 'hamza_mid', 'الهمزة المتوسطة على ألف لأن الفتحة أقوى.');
  lex(['شيئ'], 'شيء', 'hamza_end', 'الهمزة المتطرفة بعد ياء ساكنة بتتكتب على السطر: «شيء».');
  lex(['شئ'], 'شيء', 'hamza_end', 'الهمزة المتطرفة بعد ياء ساكنة بتتكتب على السطر: «شيء».');
  lex(['قران'], 'قرآن', 'word_form', '«قرآن» فيها ألف بعد الهمزة، والهمزة على ألف: قرآن.');
  lex(['مراة'], 'مرآة', 'word_form', '«مرآة» همزتها على ألف وبعدها ألف.');
  lex(['مكافاة'], 'مكافأة', 'hamza_mid');
  lex(['امراة'], 'امرأة', 'hamza_mid', '«امرأة» أولها همزة وصل (ألف من غير همزة) والهمزة المتوسطة على ألف.');
  lex(['امراءة'], 'امرأة', 'hamza_mid');
  lex(['اية'], 'آية', 'word_form', '«آية» أولها ألف وهمزة بعدها.');
  lex(['الان'], 'الآن', 'word_form', '«الآن» فيها ألف بعد الهمزة.');
  lex(['القران'], 'القرآن', 'word_form');
  lex(['الاخرة'], 'الآخرة', 'word_form');
  lex(['الاية'], 'الآية', 'word_form');
  lex(['باذن'], 'بإذن', 'qat');
  lex(['اللة'], 'الله', 'word_form', 'لفظ الجلالة بيتكتب «الله» بهاء واحدة.');
  lex(['هاذا'], 'هذا', 'word_form', '«هذا» بألف واحدة بعد الهاء.');
  lex(['هاذه', 'هاذي'], 'هذه', 'word_form');
  lex(['هذة'], 'هذه', 'ha', '«هذه» آخرها هاء مش تاء مربوطة.');
  lex(['اللذي'], 'الذي', 'word_form');
  lex(['اللتي'], 'التي', 'word_form');
  /* تنوين */
  lex(['شكرا'], 'شكرًا', 'tanwin');
  lex(['جدا'], 'جدًا', 'tanwin');
  lex(['ايضا', 'أيضا'], 'أيضًا', 'tanwin');
  lex(['مثلا'], 'مثلًا', 'tanwin');
  lex(['فعلا'], 'فعلًا', 'tanwin');
  lex(['تقريبا'], 'تقريبًا', 'tanwin');
  lex(['دائما'], 'دائمًا', 'tanwin');
  lex(['احيانا', 'أحيانا'], 'أحيانًا', 'tanwin');
  lex(['ابدا', 'أبدا'], 'أبدًا', 'tanwin');
  lex(['غالبا'], 'غالبًا', 'tanwin');
  lex(['قليلا'], 'قليلًا', 'tanwin');
  lex(['كثيرا'], 'كثيرًا', 'tanwin');
  lex(['جميعا'], 'جميعًا', 'tanwin');
  lex(['معا'], 'معًا', 'tanwin');
  lex(['سويا'], 'سويًا', 'tanwin');
  lex(['اولا', 'أولا'], 'أولًا', 'tanwin');
  lex(['ثانيا', 'ثانيا'], 'ثانيًا', 'tanwin');
  lex(['اخيرا', 'أخيرا'], 'أخيرًا', 'tanwin');
  lex(['حاليا', 'حاليا'], 'حاليًا', 'tanwin');
  lex(['يوميا'], 'يوميًا', 'tanwin');
  lex(['شخصيا'], 'شخصيًا', 'tanwin');
  lex(['خصوصا'], 'خصوصًا', 'tanwin');
  lex(['عموما'], 'عمومًا', 'tanwin');
  lex(['طبعا'], 'طبعًا', 'tanwin');
  lex(['صباحا'], 'صباحًا', 'tanwin');
  lex(['ليلا'], 'ليلًا', 'tanwin');
  lex(['نهارا'], 'نهارًا', 'tanwin');
  lex(['فورا'], 'فورًا', 'tanwin');
  lex(['غدا'], 'غدًا', 'tanwin');
  lex(['مطلقا'], 'مطلقًا', 'tanwin');
  lex(['اطلاقا', 'إطلاقا'], 'إطلاقًا', 'tanwin');
  lex(['نهائيا'], 'نهائيًا', 'tanwin');
  lex(['فعليا'], 'فعليًا', 'tanwin');
  lex(['رسميا'], 'رسميًا', 'tanwin');
  lex(['عالميا'], 'عالميًا', 'tanwin');
  lex(['محليا'], 'محليًا', 'tanwin');
  lex(['اسبوعيا', 'أسبوعيا'], 'أسبوعيًا', 'tanwin');
  lex(['شهريا'], 'شهريًا', 'tanwin');
  lex(['سنويا'], 'سنويًا', 'tanwin');
  lex(['مجددا'], 'مجددًا', 'tanwin');
  lex(['جيدا'], 'جيدًا', 'tanwin');
  lex(['اكيد'], 'أكيد', 'qat');
  lex(['اروح'], 'أروح', 'qat');
  lex(['اكلم'], 'أكلم', 'qat');
  lex(['اجيب'], 'أجيب', 'qat');
  lex(['انزل'], 'أنزل', 'qat');
  lex(['انا'], 'أنا', 'qat');
  lex(['انت'], 'أنت', 'qat');
  lex(['انتم'], 'أنتم', 'qat');
  lex(['انتن'], 'أنتن', 'qat');
  lex(['انتما'], 'أنتما', 'qat');
  lex(['الي', 'الى'], 'إلى', 'qat', '«إلى» أولها همزة قطع تحت الألف.');
  lex(['الاخر'], 'الآخر', 'word_form', '«الآخر» فيها ألف بعد الهمزة.');
  lex(['الأخر'], 'الآخر', 'word_form', '«الآخر» فيها ألف بعد الهمزة.');
  lex(['الاخرين'], 'الآخرين', 'word_form');
  lex(['الاول'], 'الأول', 'qat');
  lex(['الاولى'], 'الأولى', 'qat');
  lex(['أبن'], 'ابن', 'wasl', '«ابن» أولها همزة وصل، ألف من غير همزة.');
  lex(['أليك'], 'إليك', 'qat');
  lex(['راى'], 'رأى', 'hamza_mid', 'الهمزة المتوسطة على ألف: «رأى».');
  lex(['اقرا'], 'اقرأ', 'hamza_end', 'الهمزة المتطرفة بعد الألف بتتكتب على السطر: «اقرأ».');
  lex(['أقرا'], 'أقرأ', 'hamza_end', 'الهمزة المتطرفة بعد الألف بتتكتب على السطر: «أقرأ».');
  lex(['راي'], 'رأي', 'hamza_mid');
  lex(['أسم'], 'اسم', 'wasl', '«اسم» أولها همزة وصل، ألف من غير همزة.');
  lex(['أسمه'], 'اسمه', 'wasl');
  lex(['أسمك'], 'اسمك', 'wasl');
  lex(['أسمي'], 'اسمي', 'wasl');
  /* همزة الوصل: الأسماء بتتكتب ألف من غير همزة، والغلط فيها «إ» أو «أ» */
  ['استخدام','استقبال','استمرار','استعداد','استفسار','استخراج','استثمار','استشارة','استقالة',
   'استمارة','استيعاب','استغلال','استنتاج','استجابة','استعمال','استيراد','استبدال','استلام',
   'اجتماع','اجتماعي','اشتراك','ابتكار','اكتشاف','احترام','احتمال','اختيار','اختبار','انتظار',
   'انتقال','انتصار','انطلاق','انسحاب','انفجار','انتهاء','انتباه','انضمام','ارتفاع','اعتراف'
  ].forEach(function (w) { var st = w.slice(1); lex(['إ' + st, 'أ' + st], w, 'wasl',
      'الكلمة دي أولها همزة وصل، بتتكتب ألف من غير همزة.'); });

  /* الأفعال: «إ» الغلط دايماً، لكن «أ» ممكن تكون مضارع سليم (أذهب = أنا أذهب) */
  ['اجتمع','اجتمعت','اشترك','اشتركت','ابتكر','ابتسم','ابتسمت','اكتشف','اكتشفت','اكتفى',
   'احترم','اختار','اختبر','انتظر','انتقل','انتصر','انطلق','انسحب','انفجر','انتهى','انتهت',
   'انتهيت','انتبه','انضم','ارتفع','اعترف','اشتريت','استطاع','استخدم','استخدمت','استقبل',
   'استمر','استعد','استفسر','استخرج','استغرق','استسلم','انظر','انظري','اذهب','اكتب','اقرأ',
   'اجلس','اسمع','افتح','اغلق','اعمل','اجعل','اترك','ابدأ'
  ].forEach(function (w) { lex(['إ' + w.slice(1)], w, 'wasl',
      'الفعل ده أول همزته وصل، بتتكتب ألف من غير همزة.'); });

  /* ---------- عبارات (أكتر من كلمة) ---------- */
  var PHRASES = [
    { words: ['انشاء', 'الله'], fix: 'إن شاء الله', rule: 'word_form',
      why: '«إن شاء الله» تلات كلمات: «إن» بهمزة قطع، و«شاء» بالفعل، و«الله».' },
    { words: ['ان', 'شاء', 'الله'], fix: 'إن شاء الله', rule: 'qat',
      why: '«إن» بهمزة قطع في أول الجملة.' },
    { words: ['انشالله'], fix: 'إن شاء الله', rule: 'word_form',
      why: '«إن شاء الله» تلات كلمات منفصلة.' },
    { words: ['لا', 'اله', 'الا'], fix: 'لا إله إلا', rule: 'qat',
      why: '«إله» بهمزة قطع تحت الألف، و«إلا» همزتها قطع.' },
    { words: ['باذن', 'الله'], fix: 'بإذن الله', rule: 'qat', why: '«إذن» بهمزة قطع تحت الألف.' },
    { words: ['ان', 'الله'], fix: 'إن الله', rule: 'qat', why: '«إن» بهمزة قطع في أول الكلام.' }
  ];

  /* ---------- أفعال الماضي/المضارع لأحكام «لا» و«ما» ---------- */
  var PAST = new Set(('ذهب ذهبت ذهبوا كتب كتبت قال قالت قالوا كان كانت كانوا رأى رأيت شاهد شاهدت ' +
    'أكل أكلت شرب شربت نام نمت لعب لعبت درس درست فهم فهمت عرف عرفت نسي نسيت سمع سمعت ' +
    'قرأ قرأت عمل عملت جيت? جاء جاءت وصل وصلت سافر سافرت رجع رجعت أخذ أخذت أعطى أعطيت ' +
    'فعل فعلت حصل حصلت وجد وجدت تحدث تحدثت كلم كلمت').split(' ').filter(Boolean));
  var PRES = new Set(('يذهب تذهب أذهب نذهب يكتب تكتب يفعل تفعل يعمل تعمل يقول تقول يريد تريد ' +
    'يعرف تعرف يقرأ تقرأ يأكل تأكل ينام تنام اذهب اكتب افعل اعمل اقول اريد اعرف اكل انام').split(' '));

  /* ---------- المرشّحات ---------- */
  var RATIO = { ta: 4, ha: 12, ya: 6, alef_maqsura: 6, waw: 4, qat: 4, al: 4, wasl: 4 };
  var MIN_COUNT = 30;     /* ومش أقل من ٣٠ مرة في القايمة */
  var UNKNOWN_MIN = 150;  /* كلمة مش في القايمة خالص: المرشّح لازم يكون شائع */
  var MAX_FREQ = 500000;  /* كلمة شائعة جدًا: مش بنلمسها */

  function candidates(p) {
    var out = [];
    var last = p.slice(-1), body = p.slice(0, -1), f = p.charAt(0), rest = p.slice(1);
    if (last === 'ه') out.push({ w: body + 'ة', rule: 'ta' });
    if (last === 'ة') out.push({ w: body + 'ه', rule: 'ha' });
    if (last === 'ى') out.push({ w: body + 'ي', rule: 'ya' });
    if (last === 'ي') out.push({ w: body + 'ى', rule: 'alef_maqsura' });
    if (last === 'و') out.push({ w: p + 'ا', rule: 'waw' });
    if (p.length > 2) {
      if (f === 'ا' && p.slice(0, 2) !== 'ال') {
        out.push({ w: 'أ' + rest, rule: 'qat' });
        out.push({ w: 'إ' + rest, rule: 'qat' });
        out.push({ w: 'آ' + rest, rule: 'qat' });
      } else if (f === 'إ' && p.slice(0, 3) === 'إست') {
        out.push({ w: 'است' + p.slice(3), rule: 'wasl' });
      }
    }
    var mAl = /^(و|ف|ب|ك|ل)?الا/.exec(p);
    if (mAl && p.length > mAl[0].length) {
      var pre = mAl[0], restAl = p.slice(pre.length);
      out.push({ w: pre + 'إ' + restAl, rule: 'al' });
      out.push({ w: pre + 'أ' + restAl, rule: 'al' });
      out.push({ w: pre + 'آ' + restAl, rule: 'al' });
    }
    return out;
  }

  var AN_RE = /^ان(ه|ها|هم|هن|ك|ي|نا|كم|ا)?$/;

  /* لو الكلمة المرشّحة نفسها محتاجة تصحيح، بنكمّل التصحيح لآخره */
  function resolve(w) {
    if (LEX[w] && LEX[w].fix !== w) {
      return { fix: LEX[w].fix, rule: LEX[w].rule, level: 'error', why: LEX[w].note || '' };
    }
    if (AN_RE.test(w)) {
      var rest = w.slice(2);
      return { fix: 'أن' + rest + ' / إن' + rest, rule: 'an_in', level: 'review',
               why: '«' + w + '» ناقصها همزة. لو الجملة توكيد أو في أول الكلام الأصح «إن' + rest +
                    '»، ولو بعد فعل زي «أريد» أو «أعتقد» الأصح «أن' + rest + '».' };
    }
    return null;
  }

  function issue(start, end, raw, fix, rule, level, why, tip) {
    return { start: start, end: end, raw: raw, fix: fix, rule: rule, level: level,
             why: why || (RULES[rule] ? RULES[rule].why : ''), tip: tip || (RULES[rule] ? RULES[rule].tip : '') };
  }

  /* الكلمة لو شكلها مشتق من كلمة معروفة (بادئة/لاحقة) مش بنعلّم عليها */
  var PREF = ['وال','بال','فال','كال','لل','ال','بت','ما','سي','سن','س','و','ف','ب','ل','ك','ه'];
  var SUFF = ['ها','هم','هن','كم','كن','نا','ات','ين','ون','ان','وا','تم','تن','ه','ك','ي'];

  function looksDerived(p) {
    var i, j, a, s2, rest;
    for (i = 0; i < PREF.length; i++) {
      a = PREF[i];
      if (p.length > a.length + 2 && p.slice(0, a.length) === a) {
        rest = p.slice(a.length);
        if (cnt(rest) > 0) return true;
        for (j = 0; j < SUFF.length; j++) {
          s2 = SUFF[j];
          if (rest.length > s2.length + 2 && rest.slice(-s2.length) === s2 && cnt(rest.slice(0, -s2.length)) > 0) return true;
        }
      }
    }
    for (j = 0; j < SUFF.length; j++) {
      s2 = SUFF[j];
      if (p.length > s2.length + 2 && p.slice(-s2.length) === s2 && cnt(p.slice(0, -s2.length)) > 0) return true;
    }
    return false;
  }

  /* كلمة مش عارفينها: بتطلع «راجع» بالأصفر، مش غلطة */
  function unknownWord(p) {
    if (p.length < 3) return null;
    if (cnt(p) > 0 || tail().has(p)) return null;
    if (PROTECT.has(p) || DIALECT.has(p) || NAMES.has(p)) return null;
    if (looksDerived(p)) return null;
    return { fix: 'راجع الكلمة', rule: 'unknown', level: 'review',
             why: '«' + p + '» مش في قايمة الكلمات اللي التطبيق عارفها. راجعها بنفسك: يمكن ناقصة حرف، أو اسم علم، أو كلمة مش شهيرة.' };
  }

  /* ---------- فحص كلمة واحدة ---------- */
  function hasHarakat(w) { return /[\u064B-\u0652]/.test(w); }

  function checkWord(p, raw) {
    if (!p) return null;
    if (LEX[p]) {
      var L = LEX[p];
      if (L.fix === p) return null;
      if (raw && hasHarakat(raw) && plain(L.fix) === p) return null; /* مكتوبة صح بالتشكيل */
      return { fix: L.fix, rule: L.rule, level: 'error', why: L.note || '' };
    }
    if (PROTECT.has(p) || DIALECT.has(p)) return null;
    if (AN_RE.test(p)) {
      var rest = p.slice(2);
      return { fix: 'أن' + rest + ' / إن' + rest, rule: 'an_in', level: 'review',
               why: '«' + p + '» ناقصها همزة. لو الجملة توكيد أو في أول الكلام الأصح «إن' + rest +
                    '»، ولو بعد فعل زي «أريد» أو «أعتقد» الأصح «أن' + rest + '».' };
    }
    if (p === 'الا') {
      return { fix: 'إلا / ألا', rule: 'word_form', level: 'review',
               why: '«الا» ناقصها همزة: «إلا» للاستثناء، و«ألا» للتنبيه أو التحذير.' };
    }
    if (/ةًا|ةاً/.test(p)) {
      return { fix: p.replace(/ةًا|ةاً/, 'ةً'), rule: 'tanwin', level: 'error',
               why: 'التنوين في آخر الكلمة بيتكتب على التاء المربوطة نفسها: «مدرسةً».' };
    }
    var cw = cnt(p);
    if (cw > MAX_FREQ) return null;
    var cands = candidates(p), best = [];
    for (var c = 0; c < cands.length; c++) {
      var cd = cands[c], cc = cnt(cd.w);
      if (cc <= 0) continue;
      if (cw === 0) { if (cc >= UNKNOWN_MIN) best.push({ w: cd.w, rule: cd.rule, cc: cc }); }
      else if (cc >= MIN_COUNT && cc >= (RATIO[cd.rule] || 4) * cw) best.push({ w: cd.w, rule: cd.rule, cc: cc });
    }
    if (!best.length) { if (tail().has(p)) return null; return unknownWord(p); }
    best.sort(function (x, y) { return y.cc - x.cc; });
    var top = best[0], second = best[1];
    if (second && second.cc * 3 > top.cc) {
      return { fix: top.w + ' / ' + second.w, rule: top.rule, level: 'review',
               why: '«' + p + '» ممكن تكون «' + top.w + '» أو «' + second.w + '»، حسب معنى الجملة.' };
    }
    var fin = resolve(top.w);
    if (fin) return fin;
    return { fix: top.w, rule: top.rule, level: 'error' };
  }

  /* فحص خفيف: قاموس الأخطاء وبس (بيستخدم بعد «و» و«ف» و«ب» و«ال») */
  function checkWordLex(q) {
    if (LEX[q] && LEX[q].fix !== q) return { fix: LEX[q].fix, rule: LEX[q].rule, level: 'error', why: LEX[q].note || '' };
    if (AN_RE.test(q)) {
      var rest = q.slice(2);
      return { fix: 'أن' + rest + ' / إن' + rest, rule: 'an_in', level: 'review',
               why: '«' + q + '» ناقصها همزة. لو الجملة توكيد أو في أول الكلام الأصح «إن' + rest +
                    '»، ولو بعد فعل زي «أريد» أو «أعتقد» الأصح «أن' + rest + '».' };
    }
    return null;
  }

  /* ---------- التحليل ---------- */
  var VERB_BEFORE = /^(أريد|اريد|أحب|احب|أعتقد|اعتقد|أظن|اظن|أتمنى|اتمنى|أحاول|احاول|يجب|يمكن|أستطيع|استطيع|ينبغي|أحتاج|احتاج|قررت|حاولت)$/;

  function analyze(text) {
    var issues = [];
    var re = /[\u0621-\u064A\u064B-\u0655\u0670\u0640]+/g;
    var toks = [], m;
    while ((m = re.exec(text))) toks.push({ s: m.index, e: m.index + m[0].length, raw: m[0], p: plain(m[0]) });
    var used = new Array(toks.length).fill(false);

    for (var pi = 0; pi < PHRASES.length; pi++) {
      var ph = PHRASES[pi], n = ph.words.length;
      for (var i = 0; i + n <= toks.length; i++) {
        var ok = true;
        for (var k = 0; k < n; k++) { if (toks[i + k].p !== ph.words[k] || used[i + k]) { ok = false; break; } }
        if (!ok) continue;
        for (k = 0; k < n; k++) used[i + k] = true;
        issues.push(issue(toks[i].s, toks[i + n - 1].e, text.slice(toks[i].s, toks[i + n - 1].e),
          ph.fix, ph.rule, 'error', ph.why));
      }
    }

    for (i = 0; i < toks.length; i++) {
      if (used[i]) continue;
      var t = toks[i], p = t.p;
      if (!p) continue;
      var prevTok = i > 0 ? toks[i - 1] : null;
      var prev = prevTok ? prevTok.p : '';

      if (prevTok && prev === 'لا' && PAST.has(p)) {
        issues.push(issue(prevTok.s, prevTok.e, prevTok.raw, 'ما', 'la_ma', 'review',
          'النفي بالماضي بيبقى بـ«ما»: «ما ذهبت». و«لا» للنفي في الحاضر.', RULES.la_ma.tip));
        prevTok.done = true;
      }
      if (prevTok && prev === 'ما' && PRES.has(p)) {
        issues.push(issue(prevTok.s, prevTok.e, prevTok.raw, 'لا', 'la_ma', 'review',
          'لو المقصود نفي في الحاضر، الأصح «لا»: «لا أذهب».', RULES.la_ma.tip));
        prevTok.done = true;
      }
      if (p === 'إن' && VERB_BEFORE.test(prev)) {
        issues.push(issue(t.s, t.e, t.raw, 'أن', 'an_in', 'review',
          'بعد الأفعال دي الأصح «أن»: «أريد أن أتعلم».', RULES.an_in.tip));
        continue;
      }
      if (t.done) continue;

      var r = checkWord(p, t.raw);
      var f0 = p.charAt(0);
      var rest1 = p.slice(1);
      var afterAl = rest1.slice(0, 2) === 'ال';
      var strip = (p.length > 3 && (f0 === 'و' || f0 === 'ف')) || (p.length > 4 && 'وفبلك'.indexOf(f0) >= 0 && afterAl);
      if (!r && strip) {
        var sub = checkWordLex(rest1);
        if (!sub) {
          var s3 = checkWord(rest1, rest1);
          if (s3 && (afterAl || s3.rule === 'waw')) sub = s3;
        }
        if (sub) r = { fix: p.charAt(0) + sub.fix, rule: sub.rule, level: sub.level, why: sub.why, tip: sub.tip };
      }
      if (r) issues.push(issue(t.s, t.e, t.raw, r.fix, r.rule, r.level, r.why || undefined, r.tip || undefined));
    }
    issues.sort(function (x, y) { return x.start - y.start; });
    return { issues: issues,
             errors: issues.filter(function (x) { return x.level === 'error'; }).length,
             reviews: issues.filter(function (x) { return x.level === 'review'; }).length };
  }

  var API = { analyze: analyze, RULES: RULES, cnt: cnt, plain: plain, _dict: dict };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  g.Imlaa = API;
})(typeof window !== 'undefined' ? window : globalThis);
