import { CdkScrollable } from "@angular/cdk/scrolling";
import {
  Component,
  OnInit,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
} from "@angular/core";
import {
  MAT_DIALOG_DATA,
  MatDialogContent,
  MatDialogModule,
  MatDialogRef,
  MatDialogTitle,
} from "@angular/material/dialog";
import { Document, DocumentService } from "@efaps/pos-library";
import { TranslateService } from "@ngx-translate/core";

import { DocumentComponent } from "../../shared/document/document.component";

@Component({
  selector: "app-document-dialog",
  templateUrl: "./document-dialog.component.html",
  styleUrls: ["./document-dialog.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatDialogTitle,
    CdkScrollable,
    MatDialogContent,
    DocumentComponent,
    MatDialogModule,
  ],
})
export class DocumentDialogComponent implements OnInit {
  private documentService = inject(DocumentService);
  private translateService = inject(TranslateService);

  dialogRef = inject<MatDialogRef<DocumentDialogComponent>>(MatDialogRef);
  data = inject(MAT_DIALOG_DATA);

  document = signal<Document | undefined>(undefined);
  title = computed(() => {
    const document = this.document();
    return document
      ? `${this.translateService.instant(this.data.type)}: ${document.number}`
      : "";
  });

  ngOnInit() {
    switch (this.data.type) {
      case "RECEIPT":
        this.documentService.getReceipt(this.data.id).subscribe({
          next: (data) => this.document.set(data),
        });
        break;
      case "INVOICE":
        this.documentService.getInvoice(this.data.id).subscribe({
          next: (data) => this.document.set(data),
        });
        break;
      case "TICKET":
        this.documentService.getTicket(this.data.id).subscribe({
          next: (data) => this.document.set(data),
        });
        break;
      case "CREDITNOTE":
        this.documentService.getCreditNote(this.data.id).subscribe({
          next: (data) => this.document.set(data),
        });
        break;
      default:
        console.log("NO DOC?");
    }
  }
}
