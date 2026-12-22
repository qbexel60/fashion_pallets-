import Container from './Container';
import { ORDER_NOTES, ORDER_STEPS } from '@/constants/howToOrder';

export default function HowItWorks() {
  return (
    <Container>
      <div id="howitworks" className="mb-20 mt-10 font-sans">
        <h2 className="text-4xl font-bold">Order Process</h2>
        <div lang="bn">
          <ol className="mt-6 grid gap-3 md:grid-cols-4">
            {ORDER_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4 rounded-2xl bg-white/[0.07] p-4 md:flex-col">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#8B34AA] text-lg font-bold"
                  aria-hidden="true"
                >
                  {'১২৩৪'[index]}
                </span>
                <div>
                  <h3 className="text-lg font-bold leading-7">{step.title}</h3>
                  <p className="mt-1 leading-7 text-gray-200">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm leading-6 text-gray-300">{ORDER_NOTES}</p>
        </div>
      </div>
    </Container>
  );
}
