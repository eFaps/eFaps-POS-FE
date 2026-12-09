import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";
import { MatTab, MatTabContent, MatTabGroup } from "@angular/material/tabs";
import {
  Balance,
  BalanceService,
  BalanceSummary,
  CashEntry,
  CashEntryType,
  ConfigService,
  Currency,
  DocumentService,
  PayableHead,
  PrintService,
  WorkspaceService,
} from "@efaps/pos-library";
import { TranslateService } from "@ngx-translate/core";
import { Subscription } from "rxjs";

import { ConfirmDialogComponent } from "../../shared/confirm-dialog/confirm-dialog.component";
import { PrintDialogComponent } from "../../shared/print-dialog/print-dialog.component";
import { BalanceDocumentListComponent } from "../balance-document-list/balance-document-list.component";
import { BalanceListComponent } from "../balance-list/balance-list.component";
import { BalancePaymentListComponent } from "../balance-payment-list/balance-payment-list.component";
import { BalanceSummaryComponent } from "../balance-summary/balance-summary.component";
import { CashEntryDialogComponent } from "../cash-entry-dialog/cash-entry-dialog.component";
import { DocumentListComponent } from "../document-list/document-list.component";
import { OpeningBalanceDialogComponent } from "../opening-balance-dialog/opening-balance-dialog.component";
import { BALANCE_ACTIVATE_CASHENTRY } from "@app/util/keys";

@Component({
  selector: "app-balance",
  templateUrl: "./balance.component.html",
  styleUrls: ["./balance.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTabGroup,
    MatTab,
    MatButton,
    BalanceDocumentListComponent,
    BalancePaymentListComponent,
    BalanceSummaryComponent,
    MatTabContent,
    BalanceListComponent,
    DocumentListComponent,
  ],
})
export class BalanceComponent implements OnInit, OnDestroy {
  private balanceService = inject(BalanceService);
  private documentService = inject(DocumentService);
  private printService = inject(PrintService);
  private workspaceService = inject(WorkspaceService);
  private translateService = inject(TranslateService);
  private configService = inject(ConfigService);
  private dialog = inject(MatDialog);

  currentBalance = signal<Balance | undefined>(undefined);
  payables = signal<PayableHead[]>([]);
  summary = signal<BalanceSummary | undefined>(undefined);
  subscription$ = new Subscription();
  private print = false;
  private workspaceOid!: string;
  useCashEntry = signal(false);

  ngOnInit() {
    this.subscription$.add(
      this.balanceService.currentBalance.subscribe((balance) => {
        if (
          balance != null &&
          (this.currentBalance() == undefined ||
            this.currentBalance()!.id != balance.id)
        ) {
          this.currentBalance.set(balance);
          this.loadData();
        }
      }),
    );
    this.subscription$.add(
      this.workspaceService.currentWorkspace.subscribe({
        next: (workspace) => {
          if (workspace) {
            this.print = workspace.printCmds.some(
              (x) => x.target === "BALANCE",
            );
            this.workspaceOid = workspace.oid;
          }
        },
      }),
    );
    this.subscription$.add(
      this.configService
        .getSystemConfig<boolean>(BALANCE_ACTIVATE_CASHENTRY)
        .subscribe({
          next: (value) => {
            this.useCashEntry.set(value);
          },
        }),
    );
  }

  ngOnDestroy() {
    this.subscription$.unsubscribe();
  }

  loadData() {
    const currentBalance = this.currentBalance();
    if (currentBalance) {
      this.payables.set([]);
      this.documentService.getDocuments4Balance(currentBalance).subscribe({
        next: (payables) =>
          this.payables.update((current) => current.concat(payables)),
      });
      this.balanceService.getSummary(currentBalance).subscribe({
        next: (summary) => this.summary.set(summary),
      });
    }
  }

  init() {
    let dialogRef: MatDialogRef<unknown, boolean | Record<string, unknown>>;
    if (this.useCashEntry()) {
      dialogRef = this.dialog.open(OpeningBalanceDialogComponent, {
        width: "500px",
        data: { title: this.translateService.instant("BALANCE.CONFIRM-OPEN") },
      });
    } else {
      dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: "300px",
        data: { title: this.translateService.instant("BALANCE.CONFIRM-OPEN") },
      });
    }
    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        const amounts = typeof result === "object" ? result : {};
        const propertyNames = Object.getOwnPropertyNames(amounts);
        this.balanceService.init();
        if (propertyNames.length > 0) {
          const sub = this.balanceService.currentBalance.subscribe(
            (balance) => {
              if (balance != null) {
                const cashEntries: CashEntry[] = [];
                for (const property of propertyNames) {
                  cashEntries.push({
                    balanceOid: balance.id,
                    entryType: CashEntryType.OPENING,
                    amount: Number.parseFloat(String(amounts[property])),
                    currency: Currency[property as keyof typeof Currency],
                    description: "",
                  });
                }
                this.balanceService
                  .addCashEntries(balance, cashEntries)
                  .subscribe();
                sub.unsubscribe();
              }
            },
          );
        }
      }
    });
  }

  close() {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "300px",
      data: { title: this.translateService.instant("BALANCE.CONFIRM-CLOSE") },
    });
    dialogRef.afterClosed().subscribe({
      next: (result) => {
        if (result) {
          this.balanceService.close(this.currentBalance()!).subscribe({
            next: (balance) => {
              if (this.print) {
                this.dialog.open(PrintDialogComponent, {
                  data: this.printService.printBalance(
                    this.workspaceOid,
                    balance.id,
                    false,
                  ),
                });
              }
              this.currentBalance.set(undefined);
              this.payables.set([]);
              this.summary.set(undefined);
            },
          });
        }
      },
    });
  }

  hasBalance(): boolean {
    return !!this.currentBalance();
  }

  register() {
    this.dialog
      .open(CashEntryDialogComponent)
      .afterClosed()
      .subscribe({
        next: (cashEntryData) => {
          if (cashEntryData) {
            const currentBalance = this.currentBalance()!;
            this.dialog.open(PrintDialogComponent, {
              data: this.balanceService.addCashEntries(currentBalance, [
                {
                  balanceOid: currentBalance.id,
                  entryType: cashEntryData.type,
                  amount: cashEntryData.amount,
                  currency: cashEntryData.currency,
                  description: cashEntryData.description,
                },
              ]),
            });
            this.loadData();
          }
        },
      });
  }
}
