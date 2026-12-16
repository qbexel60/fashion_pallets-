import { notFound } from 'next/navigation';
import Gallery from '@/components/Gallery';
import { sectionImages } from '@/constants/SectionImages';

const SECTIONS = ['preOrdered', 'real', 'reviews'] as const;
type Section = (typeof SECTIONS)[number];

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }));
}

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!SECTIONS.includes(section as Section)) notFound();

  return (
    <div>
      <Gallery section={section} images={sectionImages[section as Section]} />
    </div>
  );
}
