import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatAutocompleteSelectedEvent } from "@angular/material/autocomplete";
import {
  Contact,
  ContactService,
  IdentificationType,
} from "@efaps/pos-library";
import { of } from "rxjs";
import { afterEach, describe, expect, it, Mock, vi } from "vitest";

import { ContactComponent } from "./contact.component";

const contacts: Contact[] = [
  {
    id: "1",
    oid: "1.1",
    name: "Juan Perez",
    idType: IdentificationType.DNI,
    idNumber: "12345678",
  },
  {
    id: "2",
    oid: "1.2",
    name: "Empresa SAC",
    idType: IdentificationType.RUC,
    idNumber: "20123456789",
  },
];

describe("ContactComponent", () => {
  let component: ContactComponent;
  let fixture: ComponentFixture<ContactComponent>;
  let contactService: { searchContacts: Mock };
  let emitted: Contact[];

  function setup(contact?: Contact) {
    contactService = { searchContacts: vi.fn(() => of(contacts)) };
    TestBed.configureTestingModule({
      imports: [ContactComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: ContactService, useValue: contactService },
      ],
    });
    fixture = TestBed.createComponent(ContactComponent);
    component = fixture.componentInstance;
    emitted = [];
    component.contactSelected.subscribe((value) => emitted.push(value));
    fixture.detectChanges();
    if (contact) {
      fixture.componentRef.setInput("contact", contact);
      fixture.detectChanges();
    }
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function input(): HTMLInputElement {
    return element().querySelector("input")!;
  }

  function type(value: string) {
    input().value = value;
    input().dispatchEvent(new Event("input"));
  }

  function toggle() {
    element()
      .querySelector<HTMLButtonElement>("mat-slide-toggle button")!
      .click();
    fixture.detectChanges();
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should create", () => {
    setup();
    expect(component).toBeTruthy();
  });

  describe("search", () => {
    it("should search by document number after the debounce", () => {
      vi.useFakeTimers();
      setup();
      type("123");
      vi.advanceTimersByTime(399);
      expect(contactService.searchContacts).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(contactService.searchContacts).toHaveBeenCalledExactlyOnceWith(
        "123",
        false,
      );
      expect(component.searchResult()).toEqual(contacts);
    });

    it("should only search for the last value within the debounce time", () => {
      vi.useFakeTimers();
      setup();
      type("1");
      vi.advanceTimersByTime(200);
      type("12");
      vi.advanceTimersByTime(400);
      expect(contactService.searchContacts).toHaveBeenCalledExactlyOnceWith(
        "12",
        false,
      );
    });

    it("should search by name after toggling", () => {
      vi.useFakeTimers();
      setup();
      toggle();
      expect(component.nameSearch).toBe(true);
      type("Juan");
      vi.advanceTimersByTime(400);
      expect(contactService.searchContacts).toHaveBeenCalledExactlyOnceWith(
        "Juan",
        true,
      );
    });
  });

  describe("setNameSearch", () => {
    it("should toggle the name search and the labels", () => {
      setup();
      expect(component.nameSearch).toBe(false);
      expect(element().textContent).toContain("Numero de Doc.");
      expect(element().textContent).toContain("Buscar por Numero de Documento");

      toggle();
      expect(component.nameSearch).toBe(true);
      expect(element().querySelector("mat-label")!.textContent).toContain(
        "Nombre",
      );
      expect(element().textContent).toContain("Buscar por Nombre");

      toggle();
      expect(component.nameSearch).toBe(false);
      expect(element().querySelector("mat-label")!.textContent).toContain(
        "Numero de Doc.",
      );
    });
  });

  describe("contact input", () => {
    it("should preselect the given contact", async () => {
      setup(contacts[1]);
      await fixture.whenStable();
      expect(component.searchResult()).toEqual([contacts[1]]);
      expect(component.searchControl.value).toEqual(contacts[1]);
      expect(input().value).toBe("Empresa SAC");
    });

    it("should ignore an undefined contact", () => {
      setup();
      fixture.componentRef.setInput("contact", undefined);
      fixture.detectChanges();
      expect(component.searchResult()).toEqual([]);
      expect(component.searchControl.value).toBeNull();
    });
  });

  describe("displayFn", () => {
    it("should display the contact name", () => {
      setup();
      expect(component.displayFn(contacts[0])).toBe("Juan Perez");
      expect(component.displayFn(undefined)).toBe("");
    });
  });

  describe("selectContact", () => {
    it("should emit the selected contact", () => {
      setup();
      component.selectContact({
        option: { value: contacts[0] },
      } as MatAutocompleteSelectedEvent);
      expect(emitted).toEqual([contacts[0]]);
    });

    it("should render the options and emit when one is chosen", async () => {
      vi.useFakeTimers();
      setup();
      input().dispatchEvent(new Event("focusin"));
      type("Emp");
      vi.advanceTimersByTime(400);
      vi.useRealTimers();
      fixture.detectChanges();
      await fixture.whenStable();

      const options = Array.from(
        document.querySelectorAll<HTMLElement>("mat-option"),
      );
      expect(options.map((o) => o.textContent?.trim())).toEqual([
        "12345678 - Juan Perez",
        "20123456789 - Empresa SAC",
      ]);
      options[1].click();
      expect(emitted).toEqual([contacts[1]]);
    });
  });
});
