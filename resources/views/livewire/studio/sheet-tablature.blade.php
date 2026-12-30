<section
    class="sheet-panel"
    x-show="visibility.sheet"
    x-cloak
    @studio-abc-change.window="scheduleSheetRender($event.detail.abc, { force: true })"
    @studio-engine-sync.window="scheduleSheetRender($event.detail.abc)"
>
    <div class="studio-panel__title no-print">Sheet Music &amp; Tablature</div>

    <div class="sheet-canvas" x-ref="sheetCanvas" wire:ignore></div>

    <div class="tab-strip">
    </div>
</section>
