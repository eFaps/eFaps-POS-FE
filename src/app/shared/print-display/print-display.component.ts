import {
  Component,
  Input,
  inject,
  input,
  signal,
  ChangeDetectionStrategy,
} from "@angular/core";
import { MatDialogRef } from "@angular/material/dialog";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { PrintService } from "@efaps/pos-library";
import { Observable, timer } from "rxjs";

@Component({
  selector: "app-print-display",
  templateUrl: "./print-display.component.html",
  styleUrls: ["./print-display.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatProgressSpinner],
})
export class PrintDisplayComponent {
  private printService = inject(PrintService);

  dialogRef = input<MatDialogRef<any>>();

  loaded = signal<boolean>(false);
  showEmptyMsg = signal<boolean>(false);
  success = signal<boolean>(false);

  previewUrls = signal<any[]>([]);

  @Input()
  set printObservable(printObservable: Observable<any> | undefined) {
    if (printObservable) {
      printObservable.subscribe((printResponses) => {
        if (printResponses != null && printResponses.length > 0) {
          printResponses.forEach(
            (_printResponse: { printer: { type: string }; key: string }) => {
              if (_printResponse.printer.type === "PREVIEW") {
                this.printService
                  .getPreview(_printResponse.key)
                  .subscribe((preview) => {
                    const reader = new FileReader();
                    reader.addEventListener(
                      "load",
                      () => {
                        this.previewUrls.update((urls) => [
                          ...urls,
                          reader.result,
                        ]);
                        this.loaded.set(true);
                      },
                      false,
                    );
                    reader.readAsDataURL(preview);
                  });
              } else {
                this.loaded.set(true);
                this.success.set(true);
                timer(5000).subscribe(() => {
                  this.dialogRef()?.close();
                });
              }
            },
          );
        } else {
          this.loaded.set(true);
          this.showEmptyMsg.set(true);
        }
      });
    }
  }
}
