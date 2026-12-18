import React from 'react';
import Container from './Container';
import socialLinks from '@/constants/socialLinks';
import { SOCIAL_ICONS, type SocialIcon } from '@/assets/brand/social-icons';

/** An 80x80 icon in the width this screen needs, from pre-sized static files: no optimizer round trip. */
function Icon({ icon, alt }: { icon: SocialIcon; alt: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pre-sized static files, see above
    <img
      src={icon.src}
      srcSet={icon.srcSet}
      sizes="80px"
      width={80}
      height={80}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="w-[80px] h-[80px]"
      style={{ color: 'transparent' }}
    />
  );
}

export default function SocialLinks() {
  return (
    <Container>
      <h2 className="text-3xl font-bold mb-5 text-white">Social Links</h2>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex justify-center items-center bg-[#252525a2] rounded-lg p-4">
          <a href={socialLinks.facebook} target="_blank" rel="noreferrer">
            <Icon icon={SOCIAL_ICONS.facebook} alt="Facebook" />
          </a>
        </div>
        <div className="flex justify-center items-center bg-[#252525a2] rounded-lg p-4">
          <a href={socialLinks.instagram} target="_blank" rel="noreferrer">
            <Icon icon={SOCIAL_ICONS.instagram} alt="Instagram" />
          </a>
        </div>
        <div className="flex justify-center items-center bg-[#252525a2] rounded-lg p-4">
          <a href={socialLinks.tiktok} target="_blank" rel="noreferrer">
            <Icon icon={SOCIAL_ICONS.tiktok} alt="TikTok" />
          </a>
        </div>
        <div className="flex justify-center items-center bg-[#252525a2] rounded-lg p-4">
          <a href={socialLinks.whatsApp} target="_blank" rel="noreferrer">
            <Icon icon={SOCIAL_ICONS.whatsApp} alt="WhatsApp" />
          </a>
        </div>
      </div>
    </Container>
  );
}
