const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Header */
const root = document.documentElement;
const isArabic = root.lang === 'ar';
const themeButton = $('#theme');
const showTheme = () => {
  const dark = root.dataset.theme === 'dark';
  themeButton.setAttribute('aria-pressed', dark);
  $('meta[name=theme-color]').content = dark ? '#150B2B' : '#F6F2FE';
};
themeButton.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('tarjuman-theme', root.dataset.theme); } catch {}
  showTheme();
};
showTheme();

const menuButton = $('.menu-button');
function setMenu(open) {
  $('#menu').classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', open);
  $('use', menuButton).setAttribute('href', open ? '#i-close' : '#i-menu');
}
menuButton.onclick = () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
$('#menu').onclick = event => { if (event.target.closest('a')) setMenu(false); };
document.addEventListener('click', event => { if (!event.target.closest('.site-header')) setMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') { setMenu(false); menuButton.focus(); }
});

/* Sample player. The three recordings say the same three sentences, so a switch lands on the same words. */
const AUDIO = 'https://tarjuman.taktek.co/home/signal/';
const LINES = {
  ar: ['أهلا بكم في إسطنبول', 'نتحدث اليوم بلغات مختلفة لكننا نتشارك فكرة واحدة', 'يبدأ الحوار حين يستطيع الجميع الاستماع'],
  en: ['Welcome to Istanbul.', 'Today, we speak different languages, but we share one idea.', 'Great conversations begin when everyone can listen.'],
  tr: ['İstanbul’a hoş geldiniz.', 'Bugün farklı diller konuşuyoruz, ama ortak bir fikrimiz var.', 'Diyalog herkes dinleyebildiğinde başlar.'],
  fr: ['Bienvenue à Istanbul.', 'Aujourd’hui, nos langues sont différentes, mais nous partageons une idée.', 'Le dialogue commence quand chacun peut écouter.'],
};
const STARTS = { ar: [0, 2.65, 8.55, 12.6], en: [0, 1.93, 5.58, 9.12], tr: [0, 3.18, 8.2, 11.59] };
const NAMES = isArabic ? { ar: 'العربية', en: 'الإنجليزية', tr: 'التركية' } : { ar: 'Arabic', en: 'English', tr: 'Turkish' };
const player = { language: root.lang, line: 0, at: 0, playing: false, silent: false, audio: null, clock: 0 };

let sampleFrame;
const sampleLabel = $('.hero-text [data-play] span').textContent;
let translation = player.language;
function selectTranslation(code) {
  translation = code;
  for (const line of $$('.translation [data-line]')) line.hidden = line.dataset.line !== code;
  for (const button of $$('.tracks button')) {
    button.classList.toggle('selected', (button.dataset.play || 'fr') === code);
  }
  $('#french').setAttribute('aria-pressed', code === 'fr');
}
$('#french').onclick = () => {
  selectTranslation(translation === 'fr' ? player.language : 'fr');
  showPlayer();
};

const lineAt = (language, time) => Math.min(2, STARTS[language].findLastIndex(start => start <= time));
function matchingTime(from, to, time) {
  const i = lineAt(from, time), a = STARTS[from], b = STARTS[to];
  return b[i] + (time - a[i]) / (a[i + 1] - a[i]) * (b[i + 1] - b[i]);
}
function showLine(index) {
  if (index === player.line) return;
  player.line = index;
  for (const element of $$('[data-line]')) {
    element.textContent = LINES[element.dataset.line][index];
    element.classList.toggle('long', element.textContent.length > 30);
    if (element.hidden) continue;
    if (!calm.matches) element.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
}
function showPlayer() {
  const { playing, language, silent } = player;
  const mainButton = $('.hero-text [data-play]');
  $('#hall').classList.toggle('playing', playing);
  heroRibbons.set({ playing, language: translation });
  for (const button of $$('[data-play]')) {
    const active = playing && (button === mainButton || button.dataset.play === language);
    $('use', button).setAttribute('href', active ? '#i-pause' : '#i-play');
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active);
  }
  if (isArabic) {
    $('span', mainButton).textContent = playing ? 'إيقاف مؤقت' : sampleLabel;
    $('#sampleNote').textContent = translation === 'fr' ? 'الترجمة الفرنسية متاحة كنص فقط'
      : !playing ? 'اختر لغة للاستماع إلى المثال'
      : silent ? 'تعذر تشغيل الصوت ويمكنك متابعة النص'
      : `تستمع الآن ب${NAMES[language]} ويمكنك تغيير اللغة`;
    return;
  }
  $('span', mainButton).textContent = playing ? 'Pause sample' : sampleLabel;
  const caption = translation === 'fr' ? 'French captions are on. ' : '';
  $('#sampleNote').textContent = caption + (!playing ? 'Choose a language to play the sample.'
    : silent ? 'Audio unavailable. Follow the captions instead.'
    : `Playing in ${NAMES[language]}. Switch languages at any time.`);
}
function tick(now) {
  if (!player.playing) return;
  if (player.silent) player.at += Math.min(.1, (now - player.clock) / 1000);
  else player.at = player.audio.currentTime;
  player.clock = now;
  if (player.at >= STARTS[player.language][3]) return stop(true);
  showLine(lineAt(player.language, player.at));
  sampleFrame = requestAnimationFrame(tick);
}
function stop(rewind) {
  cancelAnimationFrame(sampleFrame);
  player.playing = false;
  player.audio?.pause();
  if (rewind) { player.at = 0; showLine(0); }
  showPlayer();
}
function play(language) {
  guestAudio.pause();
  cancelAnimationFrame(sampleFrame);
  if (player.playing && player.language !== language) player.at = matchingTime(player.language, language, player.at);
  else if (player.language !== language) player.at = STARTS[language][player.line];
  player.audio?.pause();
  const audio = new Audio(`${AUDIO}${language}.mp3`);
  Object.assign(player, { language, audio, playing: true, silent: false, clock: performance.now() });
  audio.currentTime = player.at;
  audio.onended = () => { if (player.audio === audio) stop(true); };
  const giveUp = () => { if (player.audio === audio && player.playing) { player.silent = true; showPlayer(); } };
  audio.onerror = giveUp;
  audio.play().catch(error => { if (error.name !== 'AbortError') giveUp(); });
  showPlayer();
  sampleFrame = requestAnimationFrame(tick);
}
$$('[data-play]').forEach(button => button.onclick = () => {
  const main = button.closest('.hero-text');
  if (main && !player.playing && $('.receiver').getBoundingClientRect().bottom > innerHeight) {
    const receiver = $('.receiver').getBoundingClientRect();
    window.scrollBy({ top: receiver.bottom - innerHeight + 24 });
  }
  if (!main && button.dataset.play !== translation) {
    selectTranslation(button.dataset.play);
    if (player.playing && button.dataset.play === player.language) return showPlayer();
  }
  if (player.playing && (main || button.dataset.play === player.language)) stop(false);
  else if (main && player.audio) play(player.language);
  else {
    // The first press plays the button's own language, so Arabic visitors hear a translation.
    if (main && translation !== 'fr') selectTranslation(button.dataset.play);
    play(button.dataset.play);
  }
});
showPlayer();
const motionButton = $('#motion');
motionButton.hidden = !heroRibbons.ready || calm.matches;
calm.addEventListener('change', () => { motionButton.hidden = !heroRibbons.ready || calm.matches; });
motionButton.onclick = () => {
  const paused = motionButton.getAttribute('aria-pressed') !== 'true';
  motionButton.setAttribute('aria-pressed', paused);
  $('use', motionButton).setAttribute('href', paused ? '#i-play' : '#i-pause');
  heroRibbons.set({ paused });
};
/* The header takes the hero's colour until the hero is behind it. */
new IntersectionObserver(([entry]) => $('.site-header').classList.toggle('on-hero', entry.isIntersecting), { rootMargin: '-80px 0px 0px' }).observe($('.hero'));
/* The hall scrolls away, the voice should not surprise anyone further down. */
new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && player.playing) stop(false); }).observe($('#hall'));

/* Only run cues while their section is on screen. */
const scenes = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) entry.target.classList.add('in-view');
    entry.target.classList.toggle('offscreen', !entry.isIntersecting);
  }
});
for (const item of $$('.phone-stage, .audio-feed, .console, .details > div, .support-intro, .safety dl > div, .total, .question-intro, .closing')) scenes.observe(item);

/* Languages offered by Tarjuman, common ones first */
const LANGUAGES = isArabic ? {
  ar: 'العربية', tr: 'التركية', en: 'الإنجليزية', fr: 'الفرنسية', de: 'الألمانية', es: 'الإسبانية',
  ur: 'الأردية', ms: 'الملايوية', id: 'الإندونيسية', ru: 'الروسية', fa: 'الفارسية', zh: 'الصينية',
  pt: 'البرتغالية', it: 'الإيطالية', ja: 'اليابانية', ko: 'الكورية', hi: 'الهندية', vi: 'الفيتنامية',
  nl: 'الهولندية', pl: 'البولندية', uk: 'الأوكرانية', el: 'اليونانية', ro: 'الرومانية', sv: 'السويدية',
  bn: 'البنغالية', sw: 'السواحيلية', az: 'الأذربيجانية', bs: 'البوسنية', sq: 'الألبانية', uz: 'الأوزبكية',
  kk: 'الكازاخية', ps: 'البشتوية', so: 'الصومالية', ha: 'الهوسا', th: 'التايلاندية', ta: 'التاميلية', fil: 'الفلبينية',
} : { ar: 'Arabic', tr: 'Turkish', en: 'English', fr: 'French', de: 'German', es: 'Spanish', ur: 'Urdu', ms: 'Malay', id: 'Indonesian', ru: 'Russian', fa: 'Persian', zh: 'Chinese', pt: 'Portuguese', it: 'Italian', ja: 'Japanese', ko: 'Korean', hi: 'Hindi', vi: 'Vietnamese', nl: 'Dutch', pl: 'Polish', uk: 'Ukrainian', el: 'Greek', ro: 'Romanian', sv: 'Swedish', bn: 'Bengali', sw: 'Swahili', az: 'Azerbaijani', bs: 'Bosnian', sq: 'Albanian', uz: 'Uzbek', kk: 'Kazakh', ps: 'Pashto', so: 'Somali', ha: 'Hausa', th: 'Thai', ta: 'Tamil', fil: 'Filipino' };

/* The phone follows the scroll until the visitor operates it. */
const guest = { step: 0, language: root.lang, size: 21 };
const phone = $('#phone');
const tabs = $$('.steps [role=tab]');
const guestAudio = new Audio();
const screens = $$('.screen', phone);
const languages = $$('[data-language]', phone);
$('.camera button', phone).hidden = false;
$('.bars', phone).innerHTML = '<b></b>'.repeat(14);

function sizeCaptions() {
  $('.captions', phone).style.fontSize = `${guest.size}px`;
  $('[data-size="-3"]', phone).disabled = guest.size <= 18;
  $('[data-size="3"]', phone).disabled = guest.size >= 27;
}
function goToStep(step, focusTab = false) {
  guestAudio.pause();
  guest.step = step;
  tabs.forEach((tab, i) => {
    tab.setAttribute('aria-selected', i === step);
    tab.tabIndex = i === step ? 0 : -1;
    if (focusTab && i === step) tab.focus();
  });
  screens.forEach((screen, i) => { screen.hidden = step !== i; });
  languages.forEach(option => option.setAttribute('aria-pressed', option.dataset.language === guest.language));
  phone.setAttribute('aria-labelledby', tabs[step].id);
  if (step === 2) {
    sizeCaptions();
    const name = $('.switch-language span', phone);
    name.lang = guest.language;
    name.textContent = $('[aria-pressed=true]', phone).firstChild.textContent;
    const captions = $('.captions', phone);
    captions.lang = guest.language;
    captions.dir = guest.language === 'ar' ? 'rtl' : 'ltr';
    captions.innerHTML = LINES[guest.language].map(line => `<span>${line}</span>`).join(' ');
    captions.firstElementChild.className = 'now';
    captions.scrollTop = 0;
    const silent = guest.language === 'fr';
    $('[data-listen]', phone).hidden = $('.bars', phone).hidden = silent;
    $('.listen [role=status]', phone).textContent = silent ? (isArabic ? 'الفرنسية متاحة كنص فقط' : 'French captions only') : '';
    if (guestAudio.src) guestAudio.currentTime = 0;
  }
}
function updateGuestPlayback() {
  const button = $('[data-listen]', phone);
  if (!button) return;
  const on = !guestAudio.paused;
  $('.listen', phone).classList.toggle('on', on);
  button.setAttribute('aria-label', isArabic ? (on ? 'إيقاف مؤقت' : 'استمع') : (on ? 'Pause' : 'Listen'));
  $('use', button).setAttribute('href', on ? '#i-pause' : '#i-play');
}
guestAudio.onplay = guestAudio.onpause = updateGuestPlayback;
guestAudio.ontimeupdate = () => {
  if (guestAudio.paused || guest.step !== 2) return;
  const line = lineAt(guest.language, guestAudio.currentTime);
  const captions = $('.captions', phone);
  const next = captions.children[line];
  if (next.classList.contains('now')) return;
  $('.now', captions)?.classList.remove('now');
  next.classList.add('now');
  captions.scrollTop += next.getBoundingClientRect().top - captions.getBoundingClientRect().top - 16;
};
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) guestAudio.pause();
}).observe(phone);

tabs.forEach((tab, i) => {
  tab.onclick = () => {
    goToStep(i);
    if (matchMedia('(max-width:980px)').matches) phone.scrollIntoView({ block: 'center' });
  };
});
$('.steps').onkeydown = event => {
  const move = { ArrowDown: 1, ArrowRight: isArabic ? -1 : 1, ArrowUp: -1, ArrowLeft: isArabic ? 1 : -1 }[event.key];
  if (move) { event.preventDefault(); goToStep((guest.step + move + 3) % 3, true); }
};
phone.onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { go, language, size } = button.dataset;
  if (go) {
    goToStep(+go);
    $('[aria-pressed=true]', phone).focus({ preventScroll: true });
  } else if (language) {
    guest.language = language;
    goToStep(2);
    ($('[data-listen]:not([hidden])', phone) || $('.switch-language', phone)).focus({ preventScroll: true });
  } else if (size) {
    guest.size += +size;
    sizeCaptions();
    if (button.disabled) $('[data-size]:not(:disabled)', phone).focus({ preventScroll: true });
  } else if (guestAudio.paused) {
    if (player.playing) stop(false);
    const url = AUDIO + guest.language + '.mp3';
    if (guestAudio.src !== url || guestAudio.ended) guestAudio.src = url;
    const message = $('.listen [role=status]', phone);
    message.textContent = '';
    guestAudio.play().catch(error => {
      if (error.name !== 'AbortError') message.textContent = isArabic ? 'تعذر تشغيل الصوت ويمكنك متابعة النص' : 'Audio unavailable. You can still read the captions.';
    });
  } else guestAudio.pause();
};
goToStep(0);

const guests = $('#guests');
const sideBySide = matchMedia('(min-width:981px)');
const walkthrough = matchMedia('(min-width:981px) and (min-height:840px) and (prefers-reduced-motion:no-preference)');
let manual = false;
function followScroll() {
  if (manual || calm.matches) return;
  const bounds = guests.getBoundingClientRect();
  if (bounds.top > innerHeight || bounds.bottom < 0) return;
  // On shorter laptops the phone is already high in the viewport after an anchor jump.
  const start = sideBySide.matches ? .41 : .53;
  const progress = walkthrough.matches
    ? (32 - bounds.top) / (innerHeight * .56)
    : (start * innerHeight - phone.getBoundingClientRect().top) / (innerHeight * .60);
  const step = progress < .3 ? 0 : progress < .72 ? 1 : 2;
  if (step !== guest.step) goToStep(step);
}
function takeControl() {
  manual = true;
  removeEventListener('scroll', followScroll);
  removeEventListener('resize', followScroll);
}
guests.addEventListener('focusin', takeControl, { once: true });
guests.addEventListener('click', takeControl, { once: true, capture: true });
guests.classList.add('guided');
addEventListener('scroll', followScroll, { passive: true });
addEventListener('resize', followScroll);
followScroll();

/* Broadcast screen sample */
const show = { live: true, seconds: 1458, muted: new Set() };
const CHANNELS = [['en', 'English', 1.9, 112], ['tr', 'Türkçe', 2.3, 60], ['ar', 'العربية', 2.2, 148]];
const broadcast = isArabic ? {
  live: 'مباشر', break: 'استراحة', event: 'منتدى إسطنبول الدولي', listeners: 'المستمعون',
  delay: 'مدة التأخير', unit: 'ثانية', none: 'لا يوجد', mute: 'كتم الصوت', unmute: 'تشغيل الصوت',
  pause: 'إيقاف مؤقت', resume: 'استئناف البث', sample: 'مؤتمر تجريبي',
  billing: 'تدفع مقابل وقت البث فقط', paused: 'تظهر للحضور رسالة استراحة وتتوقف الفوترة',
} : {
  live: 'Live', break: 'On break', event: 'Istanbul International Forum', listeners: 'Listeners',
  delay: 'Delay', unit: 's', none: 'None', mute: 'Mute', unmute: 'Unmute',
  pause: 'Pause', resume: 'Resume', sample: 'Sample conference',
  billing: 'You only pay for time on air.', paused: 'Broadcast paused. Guests see a message and billing stops.',
};
const clock = s => [s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
const meter = [3, 5, 2, 8, 6, 10, 4, 7, 9, 5, 3, 6, 4, 2].map((level, i) =>
  `<i style="--level:${level / 10};--lag:-${(i * 179) % 580}ms"></i>`).join('');
function drawConsole(focus) {
  for (const lane of $$('.audio-feed [data-channel]')) {
    lane.classList.toggle('muted', !show.live || show.muted.has(lane.dataset.channel));
  }
  const { live, muted } = show;
  $('#console').classList.toggle('live', live);
  $('#console').innerHTML = `<div class="console-top"><span class="status">${live ? broadcast.live : broadcast.break}</span><b id="onAir">${clock(show.seconds)}</b><span class="event">${broadcast.event}</span><span class="count">${broadcast.listeners}<b>320</b></span></div>
    <div class="channels">${CHANNELS.map(([code, name, delay, listeners]) => {
      const off = muted.has(code);
      return `<article class="${off ? 'off' : ''}"><h3 lang="${isArabic ? 'ar' : code}">${isArabic ? NAMES[code] : name}</h3><div class="meter" aria-hidden="true">${meter}</div>
        <dl><div><dt>${broadcast.delay}</dt><dd>${live && !off ? delay + ' ' + broadcast.unit : broadcast.none}</dd></div><div><dt>${broadcast.listeners}</dt><dd>${listeners}</dd></div></dl>
        <p lang="${code}" dir="${code === 'ar' ? 'rtl' : 'ltr'}">${LINES[code][1]}</p><button data-mute="${code}" aria-pressed="${off}">${icon(off ? 'mute' : 'sound')}${off ? broadcast.unmute : broadcast.mute}<span class="hide"> ${NAMES[code]}</span></button></article>`;
    }).join('')}</div>
    <div class="console-bottom"><button class="break" data-break>${live ? broadcast.pause : broadcast.resume}</button><p role="status">${live ? broadcast.billing : broadcast.paused}</p><span class="sample-tag">${broadcast.sample}</span></div>`;
  if (focus) $(focus).focus();
}
$('#console').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  const code = button.dataset.mute;
  if (code) { if (!show.muted.delete(code)) show.muted.add(code); drawConsole(`[data-mute="${code}"]`); }
  else { show.live = !show.live; drawConsole('[data-break]'); }
};
setInterval(() => { if (show.live) $('#onAir').textContent = clock(++show.seconds); }, 1000);
drawConsole();

/* Aim the microphone toward a question as it opens. */
for (const question of $$('.questions details')) {
  question.addEventListener('toggle', () => {
    if (!question.open || calm.matches) return;
    $('.question-mic img').animate([{ rotate: '0deg' }, { rotate: '7deg' }, { rotate: '0deg' }], { duration: 530, easing: 'ease-out' });
  });
}

/* Price. These are the public rates and the public order form fields. */
const FIRST = 55, EXTRA = 15;
const formatAmount = n => n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const amount = $('#amount');
const error = $('#quote-error');
const hours = $('#hours');
$('#languages').innerHTML = Object.entries(LANGUAGES).map(([code, name], i) => `<label ${i > 5 ? 'class="extra" hidden' : ''}><input type="checkbox" name="languages[]" value="${code}" ${i === 1 || i === 2 ? 'checked' : ''}><span>${icon('check')}${name}</span></label>`).join('');
const more = $('#moreLanguages');
const allLanguages = $('span', more).textContent;
more.onclick = () => {
  const open = more.getAttribute('aria-expanded') !== 'true';
  more.setAttribute('aria-expanded', open);
  $('span', more).textContent = open ? (isArabic ? 'اعرض لغات أقل' : 'Show fewer languages') : allLanguages;
  $('use', more).setAttribute('href', open ? '#i-minus' : '#i-plus');
  $$('.extra').forEach(label => { label.hidden = !open && !$('input', label).checked; });
};
/* Arabic nouns follow the last two digits: 3 to 10 take the plural, whole hundreds the bare singular. */
function countArabic(n, few, many, hundreds = many) {
  const rest = n % 100;
  return `${n} ${rest >= 3 && rest <= 10 ? few : rest > 10 ? many : hundreds}`;
}
function quoteDescription(count, time) {
  if (!isArabic) return `${count} ${count === 1 ? 'language' : 'languages'} for ${time} ${time === 1 ? 'hour' : 'hours'}`;
  const languages = count === 1 ? 'لغة واحدة' : count === 2 ? 'لغتان' : countArabic(count, 'لغات', 'لغة');
  const whole = Math.floor(time);
  const duration = whole === 1 ? 'ساعة' : whole === 2 ? 'ساعتين' : countArabic(whole, 'ساعات', 'ساعة');
  return languages + ' لمدة ' + duration + (time === whole ? '' : ' ونصف');
}
function showPrice() {
  const count = $$('#languages input:checked').length;
  const time = Number(hours.value), valid = time >= 1 && time <= 1000 && Number.isInteger(time * 2);
  hours.setAttribute('aria-invalid', !valid);
  const rate = FIRST + EXTRA * (count - 1);
  const price = valid && count ? formatAmount(rate * time) : '';
  $('#order').disabled = !count || !valid;
  const previousPrice = amount.textContent;
  const noLanguage = isArabic ? 'اختر لغة واحدة على الأقل لحساب التكلفة' : 'Choose at least one language to see your price.';
  const invalidTime = isArabic ? 'أدخل مدة من ساعة إلى 1000 ساعة ويمكنك إضافة نصف ساعة' : 'Enter between 1 and 1,000 hours, in half-hour steps.';
  error.hidden = Boolean(price);
  error.textContent = price ? '' : !count ? noLanguage : invalidTime;
  if (!valid && count) hours.setAttribute('aria-describedby', 'quote-error');
  else hours.removeAttribute('aria-describedby');
  $('.quote-label').hidden = $('.quote-amount').hidden = $('.quote-details').hidden = !price;
  amount.textContent = price;
  if (price) {
    $('.quote-amount').style.setProperty('--digits', price.length + 1);
    $('#selection').textContent = quoteDescription(count, time);
    $('#hourly').textContent = isArabic ? `${countArabic(rate, 'دولارات', 'دولارا', 'دولار')} للساعة` : `$${formatAmount(rate)} per hour`;
  }
  const elapsed = valid ? time % 12 || 12 : 0;
  $('.time-arc').style.strokeDasharray = `${elapsed} 12`;
  $('.time-hand').style.transform = `rotate(${elapsed * 30}deg)`;
  $('.hour-dial').toggleAttribute('hidden', !price || price.length > 3);
  if (!calm.matches && previousPrice && price && previousPrice !== price) {
    $('.quote-amount').animate([{ opacity: .72, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 230 });
  }
  $('[data-step="-1"]').disabled = time <= 1;
  $('[data-step="1"]').disabled = time >= 1000;
}
$$('[data-step]').forEach(button => button.onclick = () => {
  const next = (Number(hours.value) || 1) + Number(button.dataset.step);
  hours.value = Math.min(1000, Math.max(1, next));
  showPrice();
});
// Keep the order form numeric even when guests use an Arabic keyboard.
if (isArabic) hours.addEventListener('input', () => {
  const normalized = hours.value.replace(/[٠-٩۰-۹]/g, digit => digit.charCodeAt(0) & 15).replace(/[٫،,]/g, '.');
  if (normalized !== hours.value) {
    const caret = hours.selectionStart;
    hours.value = normalized;
    hours.setSelectionRange(caret, caret);
  }
});
$('#estimate').addEventListener('input', showPrice);
addEventListener('pageshow', showPrice);
showPrice();
