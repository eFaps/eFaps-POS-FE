import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { BehaviorSubject } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AmountComponent } from "./amount.component";
import { KeypadService } from "@app/services";
import { KeypadComponent } from "@shared/keypad/keypad.component";

describe("AmountComponent", () => {
  let component: AmountComponent;
  let fixture: ComponentFixture<AmountComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AmountComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: KeypadService,
          useValue: {
            currentKey: new BehaviorSubject<string>(""),
            handleKeyboardEvent: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AmountComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput("currency", "PEN");
    fixture.componentRef.setInput("amount", "12.50");
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should render the currency and the amount", () => {
    const spans = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(".amount span"),
    ).map((span) => span.textContent?.trim());
    expect(spans).toEqual(["PEN", "12.50"]);
  });

  it("should emit the keys of the keypad", () => {
    const keys: string[] = [];
    component.key.subscribe((key: string) => keys.push(key));
    const keypad = fixture.debugElement.query(By.directive(KeypadComponent))
      .componentInstance as KeypadComponent;
    keypad.clickBtn("7");
    keypad.clickBtn("clear");
    expect(keys).toEqual(["7", "clear"]);
  });

  it("should emit setChange when the change button is clicked", () => {
    const spy = vi.fn();
    component.setChange.subscribe(spy);
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      ".content > button",
    ) as HTMLButtonElement;
    button.click();
    expect(spy).toHaveBeenCalledOnce();
  });
});
