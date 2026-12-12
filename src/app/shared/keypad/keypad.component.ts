import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  inject,
  input,
  output,
  ChangeDetectionStrategy,
  ElementRef,
  signal,
} from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatGridList, MatGridTile } from "@angular/material/grid-list";
import { MatIcon } from "@angular/material/icon";
import { skip, Subscription } from "rxjs";

import { KeypadService } from "../../services";

@Component({
  selector: "app-keypad",
  templateUrl: "./keypad.component.html",
  styleUrls: ["./keypad.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatGridList, MatGridTile, MatButton, MatIcon],
})
export class KeypadComponent implements OnInit, OnDestroy {
  private el = inject(ElementRef);
  private keypadService = inject(KeypadService);
  private observer?: IntersectionObserver;

  readonly showTopClear = input<boolean>(true);
  readonly showBottomClear = input<boolean>(false);
  readonly showDoubleZero = input<boolean>(true);
  readonly allowedKeys = input<string[]>([]);

  readonly key = output<string>();
  private subscriptions = new Subscription();

  visible = signal<boolean>(true);

  ngOnInit() {
    this.subscriptions.add(
      this.keypadService.currentKey
        .pipe(
          skip(1), // Skips the first value
        )
        .subscribe((data) => {
          if (this.visible()) {
            this.clickBtn(data);
          }
        }),
    );
    this.observer = new IntersectionObserver(
      ([entry]) => {
        this.visible.set(entry.isIntersecting);
      },
      {
        threshold: 0.1,
      },
    );
    this.observer.observe(this.el.nativeElement);
  }

  clickBtn(key: string) {
    this.key.emit(key);
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  @HostListener("document:keydown", ["$event"])
  handleKeyboardEvent(event: KeyboardEvent) {
    if (this.visible()) {
      this.keypadService.handleKeyboardEvent(event, this.allowedKeys());
    }
  }
}
