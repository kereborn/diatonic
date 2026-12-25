<div class="studio-controls-bar no-print">
    <label class="studio-field">
        <span>Topology</span>
        <select wire:model.live="topology" class="studio-select">
            <option value="2-row">2-Row</option>
            <option value="3-row">3-Row</option>
            <option value="hex">Hex Stagger</option>
        </select>
    </label>

    <label class="studio-field">
        <span>Tuning</span>
        <select wire:model.live="tuning" class="studio-select">
            <option value="GC">G/C</option>
            <option value="DG">D/G</option>
            <option value="CF">C/F</option>
            <option value="AD">A/D</option>
        </select>
    </label>

    <label class="studio-field">
        <span>Bellows</span>
        <select wire:model.live="bellowsDirection" class="studio-select">
            <option value="push">Push (+)</option>
            <option value="pull">Pull (-)</option>
        </select>
    </label>
</div>
