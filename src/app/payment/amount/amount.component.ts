import { Component, input, output } from "@angular/core";
import { MatButton } from "@angular/material/button";

import { KeypadComponent } from "@shared/keypad/keypad.component";

@Component({
  imports: [MatButton, KeypadComponent],
  selector: "app-amount",
  styleUrl: "./amount.component.scss",
  templateUrl: "./amount.component.html",
})
export class AmountComponent {
  currency = input.required<string>();
  amount = input.required<string>();

  key = output<string>();
  setChange = output<void>();

  onKey(key: string) {
    this.key.emit(key);
  }

  onSetChange() {
    this.setChange.emit();
  }
}
