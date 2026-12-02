const instagramLink = document.querySelector('.instagram-link');
const instagramTapInterval = 650;
let instagramTaps = 0;
let instagramTimer;
let openingQrPage = false;

instagramLink.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
    return;
  }

  event.preventDefault();
  if (openingQrPage) return;

  clearTimeout(instagramTimer);
  instagramTaps++;
  if (instagramTaps === 4) {
    openingQrPage = true;
    window.location.assign(new URL('./menu-qr.html', document.baseURI));
    return;
  }

  instagramTimer = setTimeout(() => {
    instagramTaps = 0;
    window.location.assign(instagramLink.href);
  }, instagramTapInterval);
});

window.addEventListener('pagehide', () => {
  clearTimeout(instagramTimer);
  instagramTaps = 0;
  openingQrPage = false;
});

const menuPages = document.getElementById('menu-pages');
const firstPage = document.getElementById('first-menu-page');
const menuStatus = document.getElementById('menu-status');
const slideshow = document.getElementById('menu-slideshow');
const idleDelay = 120000;
const pageInterval = 7000;
const lastPage = 100;
const batchSize = 4;
const menuImages = [];
let nextPage = 2;
let loadingPages = false;
let idleTimer;
let slideshowTimer;
let currentSlide = 0;

function waitForImage(image) {
  if (image.complete) {
    return Promise.resolve(image.naturalWidth > 0 ? image : null);
  }

  return new Promise((resolve) => {
    image.addEventListener('load', () => resolve(image), { once: true });
    image.addEventListener('error', () => resolve(null), { once: true });
  });
}

function loadPage(number) {
  const image = new Image();
  image.className = 'menu-page';
  image.alt = `الصفحة ${number} من المنيو`;
  image.decoding = 'async';
  image.src = `page${number}.png`;
  return waitForImage(image);
}

async function preloadMorePages() {
  if (loadingPages || nextPage > lastPage) return;
  loadingPages = true;

  // Skip missing files while preserving the order of the existing pages.
  while (nextPage <= lastPage) {
    const requests = [];
    while (requests.length < batchSize && nextPage <= lastPage) {
      requests.push(loadPage(nextPage++));
    }

    const images = (await Promise.all(requests)).filter(Boolean);
    if (images.length > 0) {
      menuImages.push(...images);
      menuPages.append(...images);
      break;
    }
  }

  loadingPages = false;
}

function showSlide(index) {
  const image = menuImages[index].cloneNode();
  image.removeAttribute('id');
  image.removeAttribute('fetchpriority');
  const frame = document.createElement('div');
  frame.className = 'slideshow-frame';
  frame.dataset.pageIndex = index;
  frame.style.setProperty('--slide-background', `url("${image.src}")`);
  frame.append(image);

  const previous = slideshow.querySelector('.slideshow-frame:last-child');
  if (!previous) {
    slideshow.replaceChildren(frame);
    return;
  }

  // Move the outgoing and incoming pages together, including at the wrap.
  const track = document.createElement('div');
  track.className = 'slideshow-track';
  track.append(previous, frame);
  track.addEventListener('animationend', () => {
    if (track.parentNode === slideshow) {
      slideshow.replaceChildren(frame);
    }
  }, { once: true });
  slideshow.replaceChildren(track);
}

function preloadNearSlideEnd() {
  if (currentSlide >= menuImages.length - 2) {
    void preloadMorePages();
  }
}

function startSlideshow() {
  const visibleIndex = menuImages.findIndex((image) =>
    image.getBoundingClientRect().bottom > window.innerHeight / 2
  );
  currentSlide = visibleIndex < 0 ? menuImages.length - 1 : visibleIndex;
  showSlide(currentSlide);
  document.documentElement.classList.add('slideshow-active');
  slideshow.hidden = false;
  preloadNearSlideEnd();

  slideshowTimer = setInterval(() => {
    const nextIndex = (currentSlide + 1) % menuImages.length;
    if (nextIndex !== currentSlide) {
      currentSlide = nextIndex;
      showSlide(currentSlide);
    }
    preloadNearSlideEnd();
  }, pageInterval);
}

function restartIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(startSlideshow, idleDelay);
}

function returnToManual() {
  if (!slideshow.hidden) {
    clearInterval(slideshowTimer);
    const visibleFrame = Array.from(slideshow.querySelectorAll('.slideshow-frame')).find((frame) =>
      frame.getBoundingClientRect().bottom > window.innerHeight / 2
    );
    const visibleIndex = visibleFrame ? Number(visibleFrame.dataset.pageIndex) : currentSlide;
    slideshow.hidden = true;
    slideshow.replaceChildren();
    document.documentElement.classList.remove('slideshow-active');
    menuImages[visibleIndex].scrollIntoView({ block: 'start' });
  }
  restartIdleTimer();
}

async function startMenu() {
  const image = await waitForImage(firstPage);
  if (image) {
    menuImages.push(image);
  } else {
    firstPage.remove();
    await preloadMorePages();
    if (menuImages.length === 0) {
      menuStatus.textContent = 'تعذّر تحميل المنيو. أعد تحميل الصفحة للمحاولة مرة أخرى.';
      return;
    }
  }
  menuStatus.hidden = true;

  void preloadMorePages();
  restartIdleTimer();

  for (const event of ['pointerdown', 'wheel', 'keydown']) {
    window.addEventListener(event, returnToManual, { passive: true });
  }
  window.addEventListener('scroll', () => {
    if (!slideshow.hidden) return;
    restartIdleTimer();
    if (menuPages.getBoundingClientRect().bottom < window.innerHeight * 2) {
      void preloadMorePages();
    }
  }, { passive: true });
}

void startMenu();
