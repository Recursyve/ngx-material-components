import { JsonPipe } from "@angular/common";
import { AfterViewInit, Component, effect, inject, signal, viewChild } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { MatOption, MatSelect } from "@angular/material/select";
import { NiceChipListDirective } from "@recursyve/ngx-material-components/chip-list";
import { NiceDropzone, NiceDropzoneFileSizeConfig, NiceDropzoneImageConfig } from "@recursyve/ngx-material-components/dropzone";
import { NiceFormFieldErrorDirective } from "@recursyve/ngx-material-components/form-field-error";
import { NiceLoadingDirective } from "@recursyve/ngx-material-components/loading";
import {
    NiceAsyncTypeahead,
    NiceTypeahead,
    provideAsyncTypeaheadResources
} from "@recursyve/ngx-material-components/typeahead";
import { NiceChipListItems } from "../../material-components/chip-list/items/chip-list-items";
import { ColorsTypeaheadResourceProvider, NiceColors } from "./providers/colors-typeahead-resource.provider";

@Component({
    selector: "nice-root",
    imports: [
        NiceDropzone,
        MatLabel,
        MatFormField,
        NiceTypeahead,
        MatSelect,
        MatOption,
        MatButton,
        ReactiveFormsModule,
        JsonPipe,
        NiceAsyncTypeahead,
        NiceLoadingDirective,
        NiceFormFieldErrorDirective,
        MatInput,
        NiceChipListDirective,
        NiceChipListItems
    ],
    templateUrl: "./app.template.html",
    styleUrl: "./app.style.scss",
    providers: [
        provideAsyncTypeaheadResources([ColorsTypeaheadResourceProvider])
    ]
})
export class AppComponent implements AfterViewInit {
    private _fb = inject(FormBuilder);

    private readonly typeahead = viewChild<NiceAsyncTypeahead<NiceColors, object>>("typeahead");

    public items = ["Apple", "Banana", "Orange", "Pear", "Strawberry"];
    public objectItems = [
        {
            id: 1,
            value: "Apple"
        },
        {
            id: 2,
            value: "Banana"
        },
        {
            id: 3,
            value: "Orange"
        },
        {
            id: 4,
            value: "Pear"
        },
        {
            id: 5,
            value: "Strawberry"
        }
    ];
    public loading = false;

    public dropzoneFileConfig: NiceDropzoneFileSizeConfig = {
        size: 1024,
        unit: "MB"
    };
    public dropzoneImageConfig: NiceDropzoneImageConfig = {
        recommendedSize: {
            width: 1024,
            height: 1024
        }
    };

    public formGroup = this._fb.group({
        typeahead: this._fb.control(""),
        select: this._fb.control("", [Validators.required]),
        asyncTypeahead: this._fb.control("")
    });

    public formGroupWithErrors = this._fb.group({
        name: this._fb.control("", Validators.required),
        count: this._fb.control(0, [Validators.required, Validators.min(1)]),
    });

    public chipListFormGroup = this._fb.group({
        chipList: this._fb.control(null)
    });

    public dropzoneFormGroup = this._fb.group({
        dropzone: this._fb.control(null)
    });

    public typeaheadValue = signal({});

    public readonly creatableColor = this._fb.control<NiceColors | null>(null);
    public readonly createColorLabel = (search: string) => `Create the color "${search}"`;

    constructor() {
        effect(() => {
            console.log(this.typeahead()?.activeValue());
        });
    }


    public ngAfterViewInit(): void {
        this.typeahead()?.setSearchOptions({ asearchOption: 20 });
    }

    public createColor(name: string): void {
        this.creatableColor.setValue(ColorsTypeaheadResourceProvider.create(name));
    }

    public patchSearchOptions(): void {
       this.typeahead()?.patchSearchOptions({ anotherSearchOption: "Fuchsia" });
    }

    public prefill(): void {
        this.typeahead()?.prefill("Red");
    }

    public displayResult(): void {
        this.typeaheadValue.set(this.formGroup.getRawValue());

        this.loading = true;
        setTimeout(() => {
            this.loading = false;
        }, 10000);
    }

    public disableAsyncTypeahead(): void {
        if (this.formGroup.enabled) {
            this.formGroup.disable();
        } else if (this.formGroup.disabled) {
            this.formGroup.enable();
        }
    }

    public forceRequired(): void {
        this.formGroup.get("typeahead")?.setValidators([Validators.required]);
        this.formGroup.get("typeahead")?.updateValueAndValidity();
    }

    public disableDropzone(): void {
        this.dropzoneFormGroup.controls.dropzone.disable();
    }
}
