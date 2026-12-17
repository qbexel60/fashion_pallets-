import BrandShowcase from '@/components/BrandShowcase';
import { ContactUsForm } from '@/components/contact-us-form/ContactUsForm';
import HeroDoor from '@/components/HeroDoor';
import HowItWorks from '@/components/HowItWorks';
import ClickToOrder from '@/components/products/ClickToOrder';
import SocialLinks from '@/components/SocialLinks';
import ProductLives from '@/components/ProductLives';

import React from 'react';


export default function page() {
  return (
    <div className="">
      <HeroDoor />
      <ClickToOrder />
      <BrandShowcase />
      <ProductLives />
      <HowItWorks />
      <SocialLinks />
      <ContactUsForm />
    </div>
  );
}
