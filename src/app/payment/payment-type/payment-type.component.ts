import {
  Component,
  OnDestroy,
  inject,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatTab, MatTabGroup } from "@angular/material/tabs";
import { AuthService, Permission, WorkspaceService } from "@efaps/pos-library";
import { LocalStorageService } from "ngx-localstorage";
import { Subscription } from "rxjs";

import { AutoComponent } from "../auto/auto.component";
import { CardComponent } from "../card/card.component";
import { CashComponent } from "../cash/cash.component";
import { FreeComponent } from "../free/free.component";
import { RedeemCreditNoteComponent } from "../redeem-credit-note/redeem-credit-note.component";

@Component({
  selector: "app-payment-type",
  templateUrl: "./payment-type.component.html",
  styleUrls: ["./payment-type.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTabGroup,
    MatTab,
    CashComponent,
    CardComponent,
    FreeComponent,
    AutoComponent,
    RedeemCreditNoteComponent,
  ],
})
export class PaymentTypeComponent implements OnDestroy {
  private authService = inject(AuthService);
  private workspaceService = inject(WorkspaceService);
  private readonly storageService = inject(LocalStorageService);

  private subscription$ = new Subscription();

  _selectedPayment: any | null =
    this.storageService.get<any>("selectedPayment");

  Permission = Permission;

  ngOnDestroy() {
    this.subscription$.unsubscribe();
  }

  get auto() {
    return this.workspaceService.hasAutoPayment();
  }

  get selected() {
    const index = this.selectedPayment[this.authService.getCurrentUsername()!];
    if (index) {
      return index;
    }
    return 0;
  }

  setIndex(data: any) {
    this.selectedPayment[this.authService.getCurrentUsername()!] = data;
    // re-assign to persist the change via the setter
    const current = this.selectedPayment;
    this.selectedPayment = current;
  }

  hasPermission(...permission: Permission[]): boolean {
    return this.authService.hasPermission(...permission);
  }

  get selectedPayment(): any {
    return this._selectedPayment == null ? {} : this._selectedPayment;
  }

  set selectedPayment(value: any) {
    this._selectedPayment = value;
    this.storageService.set("selectedPayment", value);
  }
}
