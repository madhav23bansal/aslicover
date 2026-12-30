import { UploadButton } from '@/components/upload';

export function Closing() {
  return (
    <section className="bg-marker px-4 pt-[clamp(4rem,9vw,7rem)] text-center">
      <h2 className="text-[clamp(2.2rem,6vw,4.6rem)] leading-none font-semibold tracking-tight text-balance">
        Claim se pehle, policy samajh lo.
      </h2>
      <p className="mx-auto mt-4 mb-8 max-w-lg text-lg">
        Free. No sign-up. Add the schedule and the full wording.
      </p>
      <div id="end" className="mx-auto w-fit max-md:w-full">
        <UploadButton variant="default" />
      </div>
      <p className="mt-[clamp(4rem,9vw,7rem)] border-t border-ink/15 py-5 text-base">
        This is information, not insurance advice.
      </p>
    </section>
  );
}
