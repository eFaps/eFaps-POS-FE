import { HttpErrorResponse } from "@angular/common/http";
import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatDialog } from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import {
  ConfigService,
  Contact,
  ContactService,
  DNI,
  EnquiryService,
  IdentificationType,
  IGNORED_STATUSES,
  RUC,
} from "@efaps/pos-library";
import { TranslatePipe } from "@ngx-translate/core";
import { MockPipe } from "ng-mocks";
import { LocalStorageService } from "ngx-localstorage";
import { of, throwError } from "rxjs";
import { beforeEach, describe, expect, it, Mock, vi } from "vitest";

import { CreateContactComponent } from "./create-contact.component";
import { CONTACT_ACTIVATE_EMAIL } from "@app/util/keys";

interface SetupOptions {
  useEmail?: boolean;
}

const createdContact: Contact = {
  id: "C-1",
  oid: "1.1",
  name: "Empresa SAC",
  idType: IdentificationType.RUC,
  idNumber: "20123456789",
  email: "info@example.com",
};

function taxpayer(state: string, homeState: string): RUC {
  return {
    number: "20123456789",
    name: "Empresa SAC",
    state,
    homeState,
  } as RUC;
}

describe("CreateContactComponent", () => {
  let component: CreateContactComponent;
  let fixture: ComponentFixture<CreateContactComponent>;
  let configService: { getSystemConfig: Mock };
  let contactService: { createContact: Mock };
  let snackBar: { open: Mock };
  let emitted: Contact[];

  function setup(options: SetupOptions = {}) {
    configService = {
      getSystemConfig: vi.fn(() => of(options.useEmail ?? false)),
    };
    contactService = { createContact: vi.fn(() => of(createdContact)) };
    snackBar = { open: vi.fn() };
    TestBed.configureTestingModule({
      imports: [CreateContactComponent, MockPipe(TranslatePipe)],
      providers: [
        provideZonelessChangeDetection(),
        { provide: ConfigService, useValue: configService },
        { provide: ContactService, useValue: contactService },
        { provide: EnquiryService, useValue: {} },
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: MatSnackBar, useValue: snackBar },
        {
          provide: LocalStorageService,
          useValue: { get: vi.fn(() => null), set: vi.fn() },
        },
      ],
    });
    fixture = TestBed.createComponent(CreateContactComponent);
    component = fixture.componentInstance;
    emitted = [];
    component.contactCreated.subscribe((value) => emitted.push(value));
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function setIdType(idType: IdentificationType) {
    component.contactForm.get("idType")!.setValue(idType);
    fixture.detectChanges();
  }

  function idNumberValid(value: string): boolean {
    const control = component.contactForm.get("idNumber")!;
    control.setValue(value);
    return control.valid;
  }

  describe("default", () => {
    beforeEach(() => setup());

    it("should create", () => {
      expect(component).toBeTruthy();
    });

    it("should offer all identification types", () => {
      expect(component.idTypes).toEqual([
        IdentificationType.RUC,
        IdentificationType.DNI,
        IdentificationType.CE,
        IdentificationType.PASSPORT,
        IdentificationType.OTHER,
      ]);
    });

    it("should hide the email field", () => {
      expect(configService.getSystemConfig).toHaveBeenCalledWith(
        CONTACT_ACTIVATE_EMAIL,
      );
      expect(component.useEmail).toBe(false);
      expect(
        element().querySelector('input[formControlName="email"]'),
      ).toBeNull();
    });
  });

  describe("idNumber validation", () => {
    beforeEach(() => setup());

    it("should require 11 digits for RUC", () => {
      setIdType(IdentificationType.RUC);
      expect(idNumberValid("")).toBe(false);
      expect(idNumberValid("2012345678")).toBe(false);
      expect(idNumberValid("2012345678a")).toBe(false);
      expect(idNumberValid("20123456789")).toBe(true);
    });

    it("should require 8 digits for DNI", () => {
      setIdType(IdentificationType.DNI);
      expect(idNumberValid("1234567")).toBe(false);
      expect(idNumberValid("123456789")).toBe(false);
      expect(idNumberValid("12345678")).toBe(true);
    });

    it("should require 9 digits for CE", () => {
      setIdType(IdentificationType.CE);
      expect(idNumberValid("12345678")).toBe(false);
      expect(idNumberValid("123456789")).toBe(true);
    });

    it("should only require a value for other types", () => {
      setIdType(IdentificationType.PASSPORT);
      expect(idNumberValid("")).toBe(false);
      expect(idNumberValid("AB12")).toBe(true);
      setIdType(IdentificationType.OTHER);
      expect(idNumberValid("x")).toBe(true);
    });

    it("should revalidate the current number when the type changes", () => {
      setIdType(IdentificationType.PASSPORT);
      expect(idNumberValid("12345678")).toBe(true);
      setIdType(IdentificationType.RUC);
      expect(component.contactForm.get("idNumber")!.valid).toBe(false);
      setIdType(IdentificationType.DNI);
      expect(component.contactForm.get("idNumber")!.valid).toBe(true);
    });
  });

  describe("query components", () => {
    beforeEach(() => setup());

    it("should show the taxpayer query only for RUC", () => {
      expect(element().querySelector("app-taxpayer-query")).toBeNull();
      setIdType(IdentificationType.RUC);
      expect(component.showTaxpayerQuery).toBe(true);
      expect(component.showDNIQuery).toBe(false);
      expect(element().querySelector("app-taxpayer-query")).not.toBeNull();
      expect(element().querySelector("app-dniquery")).toBeNull();
    });

    it("should show the DNI query only for DNI", () => {
      setIdType(IdentificationType.DNI);
      expect(component.showTaxpayerQuery).toBe(false);
      expect(component.showDNIQuery).toBe(true);
      expect(element().querySelector("app-taxpayer-query")).toBeNull();
      expect(element().querySelector("app-dniquery")).not.toBeNull();
    });

    it("should show no query for other types", () => {
      setIdType(IdentificationType.CE);
      expect(element().querySelector("app-taxpayer-query")).toBeNull();
      expect(element().querySelector("app-dniquery")).toBeNull();
    });
  });

  describe("email", () => {
    it("should show the email field if activated", () => {
      setup({ useEmail: true });
      expect(component.useEmail).toBe(true);
      expect(
        element().querySelector('input[formControlName="email"]'),
      ).not.toBeNull();
    });

    it("should validate the email", () => {
      setup({ useEmail: true });
      const email = component.contactForm.get("email")!;
      email.setValue("no-email");
      expect(email.valid).toBe(false);
      email.setValue("info@example.com");
      expect(email.valid).toBe(true);
    });
  });

  describe("submit", () => {
    beforeEach(() => setup({ useEmail: true }));

    function fillForm() {
      component.contactForm.setValue({
        idType: IdentificationType.RUC,
        idNumber: "20123456789",
        name: "Empresa SAC",
        email: "info@example.com",
      });
    }

    it("should create the contact and emit it", () => {
      fillForm();
      component.submit();
      expect(contactService.createContact).toHaveBeenCalledOnce();
      const [contact, options] = contactService.createContact.mock.calls[0];
      expect(contact).toEqual({
        id: null,
        oid: null,
        name: "Empresa SAC",
        idType: IdentificationType.RUC,
        idNumber: "20123456789",
        email: "info@example.com",
      });
      expect(options.context.get(IGNORED_STATUSES)).toEqual([412]);
      expect(emitted).toEqual([createdContact]);
      expect(snackBar.open).not.toHaveBeenCalled();
    });

    it("should inform if a contact with the same number exists", () => {
      contactService.createContact.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 412 })),
      );
      fillForm();
      component.submit();
      expect(emitted).toEqual([]);
      expect(snackBar.open).toHaveBeenCalledWith(
        "Un contacto con el mismo Numero ya existe!",
        undefined,
        { duration: 3000 },
      );
    });

    it("should show a generic message for other errors", () => {
      contactService.createContact.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 })),
      );
      fillForm();
      component.submit();
      expect(emitted).toEqual([]);
      expect(snackBar.open).toHaveBeenCalledWith(
        "Algo inesperado paso",
        undefined,
        { duration: 3000 },
      );
    });
  });

  describe("onTaxpayerQuery", () => {
    beforeEach(() => {
      setup();
      setIdType(IdentificationType.RUC);
    });

    function rendered(name: string): string {
      return (
        element().querySelector<HTMLInputElement>(
          `input[formControlName="${name}"]`,
        )!.value ?? ""
      );
    }

    it("should fill the form without a message for an active taxpayer", () => {
      component.onTaxpayerQuery(taxpayer("ACTIVO", "HABIDO"));
      fixture.detectChanges();
      expect(component.contactForm.value.idNumber).toBe("20123456789");
      expect(component.contactForm.value.name).toBe("Empresa SAC");
      expect(rendered("idNumber")).toBe("20123456789");
      expect(rendered("name")).toBe("Empresa SAC");
      expect(component.contactForm.valid).toBe(true);
      expect(snackBar.open).not.toHaveBeenCalled();
    });

    it("should warn about the home state", () => {
      component.onTaxpayerQuery(taxpayer("ACTIVO", "NO HABIDO"));
      expect(snackBar.open).toHaveBeenCalledWith(
        "Condición del Contribuyente: NO HABIDO",
        undefined,
        { duration: 3000 },
      );
    });

    it("should warn about the state", () => {
      component.onTaxpayerQuery(taxpayer("BAJA", "HABIDO"));
      expect(snackBar.open).toHaveBeenCalledWith(
        "Estado del Contribuyente: BAJA",
        undefined,
        { duration: 3000 },
      );
    });

    it("should combine both warnings", () => {
      component.onTaxpayerQuery(taxpayer("BAJA", "NO HABIDO"));
      expect(component.contactForm.value.name).toBe("Empresa SAC");
      expect(snackBar.open).toHaveBeenCalledExactlyOnceWith(
        "Condición del Contribuyente: NO HABIDO -- Estado del Contribuyente: BAJA",
        undefined,
        { duration: 3000 },
      );
    });

    it("should inform if there are no results", () => {
      component.onTaxpayerQuery(null as unknown as RUC);
      expect(component.contactForm.value.idNumber).toBe("");
      expect(snackBar.open).toHaveBeenCalledWith(
        "No results for the given ID",
        undefined,
        { duration: 3000 },
      );
    });
  });

  describe("onDNIQuery", () => {
    beforeEach(() => {
      setup();
      setIdType(IdentificationType.DNI);
    });

    it("should fill the form with the DNI data", () => {
      component.onDNIQuery({
        number: "12345678",
        fullName: "Juan Perez Lopez",
      } as DNI);
      expect(component.contactForm.value.idNumber).toBe("12345678");
      expect(component.contactForm.value.name).toBe("Juan Perez Lopez");
      expect(component.contactForm.valid).toBe(true);
    });

    it("should ignore an empty result", () => {
      component.onDNIQuery(null as unknown as DNI);
      expect(component.contactForm.value.idNumber).toBe("");
      expect(component.contactForm.value.name).toBe("");
    });
  });
});
