<div
    class="studio-menubar"
    role="group"
    aria-label="Studio panel visibility"
    x-data="{
        visibility: {
            treble: true,
            bass: true,
            abc: true,
            sheet: true,
            labels: true,
            highlights: true,
        },
        init() {
            window.addEventListener('studio-visibility-sync', (e) => {
                if (e.detail?.visibility) {
                    this.visibility = { ...this.visibility, ...e.detail.visibility };
                }
            });
            this.emit();
        },
        toggle(key) {
            this.visibility[key] = !this.visibility[key];
            this.emit();
        },
        emit() {
            window.dispatchEvent(new CustomEvent('studio-visibility', {
                detail: { visibility: { ...this.visibility } },
            }));
        },
    }"
>
    <button
        type="button"
        class="menu-toggle"
        @click="toggle('bass')"
        :aria-pressed="visibility.bass"
    >
        Bass
    </button>
    <button
        type="button"
        class="menu-toggle"
        @click="toggle('abc')"
        :aria-pressed="visibility.abc"
    >
        ABC
    </button>
    <button
        type="button"
        class="menu-toggle"
        @click="toggle('sheet')"
        :aria-pressed="visibility.sheet"
    >
        Sheet
    </button>
    <button
        type="button"
        class="menu-toggle"
        @click="toggle('treble')"
        :aria-pressed="visibility.treble"
    >
        Treble
    </button>
    <button
        type="button"
        class="menu-toggle"
        @click="toggle('labels')"
        :aria-pressed="visibility.labels"
    >
        Labels
    </button>
    <button
        type="button"
        class="menu-toggle"
        @click="toggle('highlights')"
        :aria-pressed="visibility.highlights"
    >
        Highlights
    </button>
</div>
