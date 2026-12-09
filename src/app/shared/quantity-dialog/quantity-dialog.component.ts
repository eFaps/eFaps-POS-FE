import { CdkScrollable } from "@angular/cdk/scrolling";
import {
  Component,
  computed,
  inject,
  KeyValueDiffers,
  signal,
} from "@angular/core";
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { MatButton } from "@angular/material/button";
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from "@angular/material/dialog";
import { MatFormField } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";

import { KeypadComponent } from "@shared/keypad/keypad.component";

@Component({
  imports: [
    ReactiveFormsModule,
    CdkScrollable,
    MatDialogContent,
    MatDialogTitle,
    MatFormField,
    MatInput,
    MatDialogActions,
    MatButton,
    KeypadComponent,
  ],
  selector: "app-quantity-dialog",
  styleUrl: "./quantity-dialog.component.scss",
  templateUrl: "./quantity-dialog.component.html",
})
export class QuantityDialogComponent {
  private fb = inject(FormBuilder);
  private dialogRef =
    inject<MatDialogRef<QuantityDialogComponent>>(MatDialogRef);
  readonly data = signal<QuantityDialogData>(inject(MAT_DIALOG_DATA));

  title = computed(() => this.data().title);
  cmdLabel = computed(() =>
    this.data().label ? this.data().label : "Actualizar",
  );

  quantityDisplay = signal<string>("");
  quantity = 0;

  constructor() {
    const initialValue = this.data().quantity ? "" + this.data().quantity : "";
    this.quantityDisplay.set(initialValue);
  }

  setQuantity(number: string) {
    let multi;
    switch (number) {
      case "clear":
        multi = "";
        break;
      case "Backspace":
        multi = this.quantityDisplay();
        if (multi.length > 0) {
          multi = multi.slice(0, -1);
        }
        break;
      default:
        multi = this.quantityDisplay() + number;
        break;
    }
    this.quantity = Number(multi);
    this.quantityDisplay.set(multi);
  }

  register() {
    this.dialogRef.close(this.quantity);
  }

  valid(): boolean {
    return this.quantity > 0;
  }
}

export interface QuantityDialogData {
  title?: string;
  label?: string;
  quantity?: number;
}
