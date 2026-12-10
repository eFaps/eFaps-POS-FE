import { provideZonelessChangeDetection, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { KeyboardComponent } from "./keyboard.component";
import { KeyboardService } from "@app/services/keyboard.service";

interface SetupOptions {
  hidden?: boolean;
  enabled?: boolean;
}

describe("KeyboardComponent", () => {
  let component: KeyboardComponent;
  let fixture: ComponentFixture<KeyboardComponent>;
  let keyboardService: {
    hidden: ReturnType<typeof signal<boolean>>;
    enabled: ReturnType<typeof signal<boolean>>;
    initKeyboard: Mock;
    clickedOutside: Mock;
  };

  async function setup(options: SetupOptions = {}) {
    keyboardService = {
      hidden: signal(options.hidden ?? false),
      enabled: signal(options.enabled ?? false),
      initKeyboard: vi.fn(),
      clickedOutside: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [KeyboardComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: KeyboardService, useValue: keyboardService },
      ],
    });
    fixture = TestBed.createComponent(KeyboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function wrapper(): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector(
      ".keyboard-wrapper",
    );
  }

  it("should create", async () => {
    await setup();
    expect(component).toBeTruthy();
  });

  describe("disabled", () => {
    beforeEach(() => setup());

    it("should not render the keyboard", () => {
      expect(component.enabled()).toBe(false);
      expect(wrapper()).toBeNull();
    });

    it("should init the keyboard once after view init", () => {
      expect(keyboardService.initKeyboard).toHaveBeenCalledOnce();
    });

    it("should init the keyboard again when it gets enabled", async () => {
      keyboardService.enabled.set(true);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.enabled()).toBe(true);
      expect(wrapper()).not.toBeNull();
      expect(keyboardService.initKeyboard).toHaveBeenCalledTimes(2);
    });
  });

  describe("enabled", () => {
    it("should render the visible keyboard", async () => {
      await setup({ enabled: true });
      expect(wrapper()).not.toBeNull();
      expect(wrapper()!.querySelector(".simple-keyboard")).not.toBeNull();
      expect(wrapper()!.classList).not.toContain("keyboard-hidden");
    });

    it("should reflect the hidden state of the service", async () => {
      await setup({ enabled: true });
      keyboardService.hidden.set(true);
      fixture.detectChanges();

      expect(component.hidden()).toBe(true);
      expect(wrapper()!.classList).toContain("keyboard-hidden");

      keyboardService.hidden.set(false);
      fixture.detectChanges();

      expect(component.hidden()).toBe(false);
      expect(wrapper()!.classList).not.toContain("keyboard-hidden");
    });

    it("should remove the keyboard when it gets disabled", async () => {
      await setup({ enabled: true });
      keyboardService.enabled.set(false);
      fixture.detectChanges();

      expect(wrapper()).toBeNull();
    });
  });

  describe("document clicks", () => {
    beforeEach(() => setup({ enabled: true }));

    it("should notify the service about clicks outside of the keyboard", () => {
      const outside = document.createElement("button");
      document.body.appendChild(outside);
      try {
        outside.click();
      } finally {
        outside.remove();
      }
      expect(keyboardService.clickedOutside).toHaveBeenCalledExactlyOnceWith(
        outside,
      );
    });

    it("should ignore clicks inside of the keyboard", () => {
      const inside = wrapper()!.querySelector(
        ".simple-keyboard",
      ) as HTMLElement;
      inside.click();
      expect(keyboardService.clickedOutside).not.toHaveBeenCalled();
    });
  });
});
