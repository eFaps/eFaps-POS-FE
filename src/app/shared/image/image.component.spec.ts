import { provideZonelessChangeDetection } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ImageComponent } from "./image.component";

describe("ImageComponent", () => {
  let component: ImageComponent;
  let fixture: ComponentFixture<ImageComponent>;
  let image$: Subject<Blob>;

  function setup() {
    image$ = new Subject<Blob>();
    TestBed.configureTestingModule({
      imports: [ImageComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MAT_DIALOG_DATA, useValue: image$.asObservable() },
      ],
    });
    fixture = TestBed.createComponent(ImageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function img(): HTMLImageElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector("img");
  }

  beforeEach(() => setup());

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should not render an image before it is loaded", () => {
    expect(component.loaded).toBe(false);
    expect(img()).toBeNull();
  });

  it("should read the image as data url", async () => {
    image$.next(new Blob(["abc"], { type: "image/png" }));

    await vi.waitFor(() => expect(component.loaded).toBe(true));
    expect(component.imageUrl).toBe("data:image/png;base64,YWJj");
  });

  it.todo("should render the loaded image");
});
