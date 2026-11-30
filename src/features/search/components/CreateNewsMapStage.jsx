import { HowItWorksDialog } from "@/client/shared/HowItWorksDialog";
import { QuestionComposer } from "@/features/search/components/QuestionComposer";
import { ShortcutWall } from "@/features/shortcuts/components/ShortcutWall";

export function CreateNewsMapStage({ hasCurrentMap, isActive, onOpenFeatured, onOpenSaved, onRemoveSaved, onReturnToRead, savedEditions, search }) {
  return <section
    className="stage-panel stage-panel-create relative flex h-full flex-col min-w-0 flex-[0_0_100%] overflow-hidden aria-hidden:pointer-events-none"
    aria-label="Create a news map"
    aria-hidden={!isActive}
    inert={!isActive}
  >
    <div className="start-layout min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
      {/* Search, then exactly one row of shortcuts; the top of a second row shows there is more. */}
      <div className="start-content relative flex min-h-[calc(100%-240px)] flex-col items-center px-6 pt-[clamp(88px,20vh,240px)] pb-8">
        <HowItWorksDialog home />
        <div className="mb-[clamp(24px,4.5vh,44px)] flex items-center gap-[.28em] text-[clamp(38px,5vw,64px)]">
          <img className="size-[1.02em]" src="/brand/newsmetro-symbol-blue.svg" alt="" aria-hidden="true" />
          <h2 className="m-0 font-editorial text-[1em] leading-none font-bold tracking-tight whitespace-nowrap text-ink">News Metro</h2>
        </div>
        <div className="w-full max-w-[620px]">
          <QuestionComposer search={search} hasCurrentMap={hasCurrentMap} />
          {hasCurrentMap ? <button
            type="button"
            className="mx-auto mt-2 flex min-h-11 items-center gap-3 border-0 bg-transparent p-0 font-sans text-sm font-semibold text-accent-deep underline decoration-1 underline-offset-4"
            onClick={onReturnToRead}
          >Return to reading <span aria-hidden="true">→</span></button> : null}
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1400px] px-[clamp(24px,5.5vw,96px)] pb-6">
        <ShortcutWall
          savedEditions={savedEditions}
          isLoading={search.isLoading}
          onOpenSaved={onOpenSaved}
          onRemoveSaved={onRemoveSaved}
          onOpenFeatured={onOpenFeatured}
        />
      </div>
    </div>
    <footer className="flex h-14 shrink-0 items-center justify-end px-[clamp(24px,5.5vw,96px)]">
      <img className="frank-signature h-8 w-16 object-contain opacity-80" src="/frank-signature.svg" alt="Frank" />
    </footer>
  </section>;
}
