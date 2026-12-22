'use client';

import { useEffect, useRef } from 'react';
import './HeroDoor.css';
import HeroImage from './HeroImage';
import { FacebookIcon, WhatsappIcon } from './HomeIcons';

// Rendered in HomePage, a client component. Its classes (hm-*, hd-*) are in HeroDoor.css, a CSS file of the home
// page alone, so no other page waits for it before it shows. Those pages fetch it in the background when they prefetch
// the home page, and Chrome's console then notes it as preloaded but not used: that is expected. The float-*
// animations of the pictures are in globals.css.

// Whether a stylesheet did not load. Chrome gives no sheet to one that took a failed background request's answer (or
// is still loading). One whose own request failed has a sheet whose rules cannot be read, like a stylesheet of another
// site (so only this site's count), and one answered with an error page has a sheet with no rules: every stylesheet of
// this site has some.
const notLoaded = (link: HTMLLinkElement) => {
  const { sheet } = link;
  if (!sheet) return true;
  try {
    return sheet.cssRules.length === 0;
  } catch {
    return new URL(link.href).origin === location.origin;
  }
};

const HeroDoor = () => {
  const phone = useRef<HTMLDivElement>(null);

  // If that background request failed, the browser gives the same failure to the stylesheet when the home page shows,
  // without asking again, and the hero would stay unstyled until a reload; so it would if the stylesheet's own request
  // failed when the home page was opened. With the file applied .hm is flex or hidden, never a plain block: then each
  // stylesheet that did not load is asked for again under a new address (at the end of <head>, so still after
  // globals.css), in place of an earlier such try. This runs each time the home page shows.
  useEffect(() => {
    if (!phone.current || getComputedStyle(phone.current).display !== 'block') return;
    const failed = new Map<string, URL>();
    for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
      if (!notLoaded(link)) continue;
      const url = new URL(link.href);
      url.searchParams.delete('again');
      failed.set(url.href, url);
      if (link.hasAttribute('data-again')) link.remove(); // an earlier try, which failed too or is still loading
    }
    for (const url of failed.values()) {
      url.searchParams.set('again', String(Date.now()));
      const again = document.createElement('link');
      again.rel = 'stylesheet';
      again.href = url.href;
      again.setAttribute('data-again', '');
      document.head.append(again);
    }
  }, []);

  return (
    <>
      {/* Mobile Version - Keep exactly as is */}
      <div ref={phone} className="hm">
        <div className="hm-door">
          <HeroImage name="bag" alt="" sizes="190px" className="hm-bag float-top-left" />
          <HeroImage name="makeup" alt="" sizes="160px" className="hm-makeup float-top-right" />
          <HeroImage name="shoe" alt="" sizes="120px" className="hm-shoe float-bottom-left" />
          <HeroImage name="watch" alt="" sizes="120px" className="hm-watch float-bottom-right" />

          <div className="custome-shadow-1"></div>
          <div className="custome-shadow-2"></div>
          <div className="custome-shadow-3"></div>
          <div className="custome-shadow-4"></div>

          <div className="hm-frame">
            <div className="hm-card">
              <h2 className="hm-tag">#dont_miss_out</h2>
              <h1 className="hm-title hero-title text-[56px]">
                <span>Buy</span> <br />
                <span>Now Or</span> <br />
                <span>Never</span>
              </h1>
              <p className="hm-text pera-details text-[16px]">
                <span className="hm-mark mr-1 animate-pulse">মাথা নষ্ট করা</span>
                exclusive
                <span className="hm-mark mx-1 animate-pulse">pre-order</span>
                drops of trendy {"women's"} bags, shoes, watches, and more at Fashion Palette BD. Handpicked from
                <span className="hm-mark mx-1 animate-pulse">China</span>, delivered to you. Join our Facebook group
              </p>
              <div className="hm-buttons">
                <a href="https://www.facebook.com/share/g/gS9Vopqx9x6sF3eU/" className="hm-fb">
                  <span>Join fb Group</span>
                  <FacebookIcon />
                </a>
                <a href="https://wa.me/8801943415089?text=Is%20someone%20available%20for%20chat%3F" className="hm-wa">
                  <span>WhatsApp</span>
                  <WhatsappIcon />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Version - Completely New Design */}
      <div className="hd">
        {/* Background Gradient */}
        <div className="hd-bg"></div>

        {/* Floating Decorative Elements */}
        <div className="hd-pictures">
          <HeroImage name="bag" alt="" sizes="(min-width: 1024px) 320px, 280px" className="hd-bag float-top-left" />
          <HeroImage
            name="makeup"
            alt=""
            sizes="(min-width: 1024px) 280px, 240px"
            className="hd-makeup float-top-right"
          />
          <HeroImage
            name="shoe"
            alt=""
            sizes="(min-width: 1024px) 240px, 200px"
            className="hd-shoe float-bottom-left"
          />
          <HeroImage
            name="watch"
            alt=""
            sizes="(min-width: 1024px) 240px, 200px"
            className="hd-watch float-bottom-right"
          />
        </div>

        {/* Main Content Container */}
        <div className="hd-content">
          <div className="text-center mb-8">
            <h2 className="hd-tag">#dont_miss_out</h2>
          </div>

          <div className="hd-card">
            <h1 className="hd-title">
              <span className="hd-buy">Buy</span>
              <span className="hd-now">Now Or</span>
              <span className="hd-never">Never</span>
            </h1>

            <p className="hd-text">
              <span className="hd-mark mr-2 animate-pulse">মাথা নষ্ট করা</span>
              exclusive
              <span className="hd-mark mx-2 animate-pulse">pre-order</span>
              drops of trendy {"women's"} bags, shoes, watches, and more at Fashion Palette BD. Handpicked from
              <span className="hd-mark mx-2 animate-pulse">China</span>, delivered to you. Join our Facebook group
            </p>

            <div className="hd-buttons">
              <a href="https://www.facebook.com/share/g/gS9Vopqx9x6sF3eU/" className="group hd-fb">
                <span>Join fb Group</span>
                <FacebookIcon className="text-2xl" />
              </a>
              <a
                href="https://wa.me/8801943415089?text=Is%20someone%20available%20for%20chat%3F"
                className="group hd-wa"
              >
                <span>WhatsApp</span>
                <WhatsappIcon className="text-2xl" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default HeroDoor;
