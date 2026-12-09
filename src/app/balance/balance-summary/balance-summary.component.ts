import { DatePipe } from "@angular/common";
import {
  Component,
  inject,
  input,
  OnInit,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import {
  BalanceSummary,
  PosLibraryModule,
  PrintService,
  WorkspaceService,
} from "@efaps/pos-library";
import { TranslatePipe } from "@ngx-translate/core";
import { Subscription } from "rxjs";

import { PrintDialogComponent } from "../../shared/print-dialog/print-dialog.component";
import { BalanceSummarySectionComponent } from "../balance-summary-section/balance-summary-section.component";

@Component({
  selector: "app-balance-summary",
  templateUrl: "./balance-summary.component.html",
  styleUrls: ["./balance-summary.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButton,
    MatIcon,
    BalanceSummarySectionComponent,
    DatePipe,
    PosLibraryModule,
    TranslatePipe,
  ],
})
export class BalanceSummaryComponent implements OnInit {
  private workspaceService = inject(WorkspaceService);
  private printService = inject(PrintService);
  private dialog = inject(MatDialog);

  [x: string]: {};
  subscription$ = new Subscription();

  summary = input.required<BalanceSummary>();
  printer = signal(false);
  printerDetailed = signal(false);
  private workspaceOid!: string;

  ngOnInit() {
    this.subscription$.add(
      this.workspaceService.currentWorkspace.subscribe({
        next: (workspace) => {
          if (workspace) {
            this.printer.set(
              workspace.printCmds.some((x) => x.target === "BALANCE"),
            );
            this.printerDetailed.set(
              workspace.printCmds.some((x) => x.target === "BALANCE_DETAILED"),
            );
            this.workspaceOid = workspace.oid;
          } else {
            this.printer.set(false);
          }
        },
      }),
    );
  }

  print(detailed: boolean) {
    this.dialog.open(PrintDialogComponent, {
      data: this.printService.printBalance(
        this.workspaceOid,
        this.summary().balance.id,
        detailed,
      ),
    });
  }

  hasBalance(): boolean {
    return this.summary && this.summary().balance != null;
  }
}
