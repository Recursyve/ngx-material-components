import { CdkConnectedOverlay, CdkOverlayOrigin } from "@angular/cdk/overlay";
import { NgClass, NgTemplateOutlet } from "@angular/common";
import {
    booleanAttribute,
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    input,
    OnInit,
    signal,
    untracked,
    viewChild,
    ViewEncapsulation
} from "@angular/core";
import { ReactiveFormsModule } from "@angular/forms";
import { MatIconButton } from "@angular/material/button";
import { MatOption } from "@angular/material/core";
import {
    MatFormField,
    MatFormFieldControl,
    MatPrefix
} from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { Observable } from "rxjs";
import { NiceTypeaheadSearchIcon } from "./icons/search/typeahead-search-icon";
import { NiceTypeaheadAutoSelectMode, NiceTypeaheadService } from "./providers";
import { NiceTypeaheadBase } from "./typeahead-base";

@Component({
    selector: "nice-async-typeahead",
    imports: [
        CdkOverlayOrigin,
        CdkConnectedOverlay,
        ReactiveFormsModule,
        MatOption,
        MatFormField,
        MatInput,
        MatIconButton,
        MatPrefix,
        NgClass,
        NgTemplateOutlet,
        NiceTypeaheadSearchIcon
    ],
    templateUrl: "./typeahead.html",
    styleUrl: "./typeahead.scss",
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    providers: [
        { provide: MatFormFieldControl, useExisting: NiceAsyncTypeahead },
        NiceTypeaheadService
    ],
    host: {
        role: "combobox",
        "aria-haspopup": "listbox",
        class: "nice-typeahead",
        "[attr.id]": "id",
        "[attr.aria-controls]": 'panelOpen ? id + "-panel" : null',
        "[attr.aria-expanded]": "panelOpen",
        "[attr.aria-required]": "required.toString()",
        "[attr.aria-disabled]": "disabled.toString()",
        "[attr.aria-invalid]": "errorState",
        "[class.nice-typeahead-disabled]": "disabled",
        "[class.nice-typeahead-invalid]": "errorState",
        "[class.nice-typeahead-required]": "required",
        "[class.nice-typeahead-empty]": "empty",
        "(keydown)": "_handleKeydown($event)",
        "(focus)": "onFocusChanged(true)",
        "(blur)": "onFocusChanged(false)"
    }
})
// eslint-disable-next-line max-len
export class NiceAsyncTypeahead<T extends object, S extends object = object>
    extends NiceTypeaheadBase<T>
    implements OnInit
{
    public readonly resource = input.required<string>();
    public readonly searchOptions = input<S | null>(null);

    /**
        * @description Priority is base on the order of the array. The first item has the highest priority.
     */
    public readonly autoSelectModes = input<NiceTypeaheadAutoSelectMode[]>(["none"]);

    /**
     * @deprecated Use autoSelectMode instead
     */
    public readonly autoSelectFirstValue = input(false, {
        transform: booleanAttribute
    });

    /**
     * Asks the resource again each time the panel opens, with the search it last answered: an item
     * created elsewhere since then shows up without a keystroke.
     */
    public readonly reloadOnOpen = input(false, { transform: booleanAttribute });

    public readonly filteredValues = computed(() => this.service.items());
    public readonly activeValue = computed(() => this.service.active());

    protected readonly optionsContainer =
        viewChild<ElementRef<HTMLElement>>("optionsContainer");

    private readonly prefilled = signal<boolean>(false);

    private readonly service =
        inject<NiceTypeaheadService<T>>(NiceTypeaheadService);

    protected override _compareWith = (o1: T, o2: T) => {
        if (!(typeof o1 === "object" && o1 && typeof o2 === "object" && o2)) {
            return o1 === o2;
        }

        if (!("id" in o1) || !("id" in o2)) {
            return o1 === o2;
        }

        return o1.id === o2.id;
    };

    /**
     * Infinite scroll internal state
     */
    private readonly scrollThresholdPercent = 0.99;
    private lastScrollHeight = 0;

    constructor() {
        super();

        effect(() => this.service.setSearchOptions(this.searchOptions()));

        effect(() => this.service.search(this._searchValue()));

        effect(() => {
            const container = this.optionsContainer();
            if (!container) {
                return;
            }

            container.nativeElement.addEventListener(
                "scroll",
                this.onScroll.bind(this)
            );
        });

        effect(() => {
            this.value = this.service.active();
        });

        effect(() => {
            if (this.focused) {
                return;
            }

            const items = this.service.items();
            untracked(() => this.service.autoSelect(items));
        });
    }

    public override ngOnInit(): void {
        super.ngOnInit();

        const autoSelectMode =
            this.autoSelectModes() ??
            (this.autoSelectFirstValue() ? ["first_result"] : ["none"]);
        const searchOptions = this.optionsContainer();
        this.service.init(this.resource(), {
            autoSelectModes: autoSelectMode,
            ...(searchOptions && { searchOptions: searchOptions }),
        });
    }

    public override open(): void {
        const wasOpen = this.panelOpen;
        super.open();

        if (this.reloadOnOpen() && !wasOpen && this.panelOpen) {
            this.service.reload();
        }
    }

    protected override _currentItems(): T[] {
        return this.filteredValues();
    }

    protected override _isLoadingItems(): boolean {
        return this.service.loading();
    }

    public override writeValue(value: T | string | number): void {
        if (typeof value === "string" || typeof value === "number") {
            this.service.setActiveFromId(value);
            return;
        }

        super.writeValue(value);
        this.service.setActive(value);
    }

    public override onFocusChanged(isFocused: boolean): void {
        super.onFocusChanged(isFocused);

        if (!isFocused) {
            return;
        }

        if (this.prefilled()) {
            this.prefilled.set(false);
            return;
        }

        this._searchControl.patchValue("");
    }

    public override formatLabel(item: T): string {
        return this.service.formatLabel(item);
    }

    public override removeActiveValue() {
        super.removeActiveValue();
        this.prefilled.set(false);
        this._searchControl.patchValue("");
        this.service.setActive(null);
    }

    protected override _onSelect(option: MatOption): void {
        this.service.setActive(option.value);

        this._setSelectionByValue(option.value);
        this._selectOptionByValue(option.value);

        this.stateChanges.next();
    }

    public prefill(searchQuery: string): void {
        this.prefilled.set(true);
        this._searchControl.patchValue(searchQuery);
    }

    public search(searchQuery: string): void {
        this.service.search(searchQuery);
    }

    public setSearchOptions(options: S | null): void {
        this.service.setSearchOptions(options);
    }

    public setActive(active: T | null): void {
        this.service.setActive(active);
    }

    public patchSearchOptions(options: S | null): void {
        this.service.patchSearchOptions(options);
    }

    public reload(): Observable<void> {
        return this.service.reload();
    }

    public reloadActive(): void {
        this.service.reloadActive();
    }

    protected onScroll(event: Event): void {
        const target = event.target as HTMLElement;
        const threshold =
            (this.scrollThresholdPercent * 100 * target.scrollHeight) / 100;
        const current = target.scrollTop + target.clientHeight;

        if (this.lastScrollHeight > target.scrollHeight) {
            this.lastScrollHeight = 0;
        }

        if (
            current > threshold &&
            this.lastScrollHeight < target.scrollHeight
        ) {
            this.service.loadMore();
            this.lastScrollHeight = target.scrollHeight;
        }
    }
}
