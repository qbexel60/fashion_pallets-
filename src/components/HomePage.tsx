'use client';

import BrandShowcase, { type ShowcaseData } from './BrandShowcase';
import { ContactUsForm } from './contact-us-form/ContactUsForm';
import HeroDoor from './HeroDoor';
import HowItWorks from './HowItWorks';
import ProductLives, { type ProductLivesData } from './ProductLives';
import ClickToOrder, { type ShopCounts } from './products/ClickToOrder';
import SocialLinks from './SocialLinks';

/**
 * The home page's sections, all in one client component although most of them never change. The page's HTML then
 * has their markup once, and its inline React data only this component's props: the gallery data, in the short form
 * of home-data.ts. As server components, their markup came a second time in that data, and the HTML was too long to
 * come in a connection's first round trip (about 14 KB, compressed).
 */
export default function HomePage({
  shop,
  showcase,
  lives,
}: {
  shop: ShopCounts;
  showcase: ShowcaseData;
  lives: ProductLivesData;
}) {
  return (
    <div className="">
      <HeroDoor />
      <ClickToOrder counts={shop} />
      <BrandShowcase {...showcase} />
      <ProductLives {...lives} />
      <HowItWorks />
      <SocialLinks />
      <ContactUsForm />
    </div>
  );
}
