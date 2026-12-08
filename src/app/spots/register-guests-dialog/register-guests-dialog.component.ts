import { CdkScrollable } from "@angular/cdk/scrolling";
import { Component, inject } from "@angular/core";
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { MatButton } from "@angular/material/button";
import { MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle } from "@angular/material/dialog";
import { MatFormField } from "@angular/material/form-field";
import { MatInput } from "@angular/material/input";
import { KeypadComponent } from "@shared/keypad/keypad.component";

@Component({
  imports: [
    CdkScrollable,
    MatDialogContent,
    MatDialogTitle,
    ReactiveFormsModule,
    MatFormField,
    MatInput,
    KeypadComponent,
    MatDialogActions,
    MatButton,],

  selector: "app-register-guests-dialog",
  styleUrl: "./register-guests-dialog.component.scss",
  templateUrl: "./register-guests-dialog.component.html",
})
export class RegisterGuestsDialogComponent {
  private fb = inject(FormBuilder);
 private dialogRef = inject<MatDialogRef<RegisterGuestsDialogComponent>>(MatDialogRef);

  quantityForm!: FormGroup;
  quantity =  0;

  constructor() {
    this.quantityForm = this.fb.group({
      quantity: ["", Validators.required],
    });
  }

  setQuantity(_number: string) {
    let multi;
    switch (_number) {
      case "clear":
        multi = "";
        break;
      default:
        multi = "" + this.quantityForm.value.quantity + _number;
        break;
    }
    this.quantityForm.patchValue({ quantity: multi });
    this.quantity = Number(multi);
  }

  register() {
    this.dialogRef.close(this.quantity);
  }
}
