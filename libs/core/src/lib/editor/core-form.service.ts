import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BuilderEngineConfig, BuilderEngineService, CORE_FORM_STORE } from '@ngx-formly/builder';
import { CoreFieldService } from '../config/core-field.service';
import { CoreLibraryService } from '../config/core-library.service';
import {
  CORE_EDITOR_CONFIG,
  CORE_LIBRARY_CONFIGS,
  CoreEditorConfig,
  FieldCategoryOption,
  LibraryConfig,
} from '../config/types';
import { FieldInfo } from '../model/types';
import { tailwindConfig } from '../panel/styling-panel/config/tailwind';
import { applyStyleValues } from '../panel/styling-panel/style-values';
import { CORE_STYLES_CONFIG } from '../panel/styling-panel/types';
import { CoreAddFieldOption } from './types';
import { PanelService } from './panel.service';

export function coreEngineConfig(
  config: CoreEditorConfig,
  libraries: LibraryConfig[],
): BuilderEngineConfig {
  return {
    ...config,
    libraries: libraries.map((lib: LibraryConfig) => ({
      id: lib.id,
      fieldTypes: lib.fieldCategoryOptions.flatMap((f: FieldCategoryOption) => f.children),
      defaultField: config.defaultTypeOption.defaultConfig,
    })),
  };
}

/** Shell facade retaining the existing editing API. */
@Injectable()
export class CoreFormService extends BuilderEngineService {
  protected readonly libraryService = inject(CoreLibraryService);
  protected readonly fieldService = inject(CoreFieldService);
  protected readonly panelService = inject(PanelService);

  readonly activeFormDisplayModeSrc = signal<'form' | 'preview' | 'json'>('form');
  readonly activeFormDisplayMode = this.activeFormDisplayModeSrc.asReadonly();
  readonly isEditMode = computed(() => this.activeFormDisplayModeSrc() === 'form');
  protected readonly mouseInsideIds = signal<string[]>([]);
  readonly activeMouseInside = computed(() => {
    const ids = this.mouseInsideIds();
    return ids.length ? ids[ids.length - 1] : null;
  });

  readonly activeSchema = computed(() => this.libraryService.activeLibrary()?.schema);

  // Same default as provideCore, for setups that provide this service on its own.
  private readonly stylesConfig = inject(CORE_STYLES_CONFIG, { optional: true }) ?? tailwindConfig;
  /** The styles config with the style value lists of the current settings. */
  readonly styles = computed(() =>
    applyStyleValues(this.stylesConfig, this.settings().styleValues ?? {}),
  );

  constructor() {
    super(
      coreEngineConfig(inject(CORE_EDITOR_CONFIG), inject(CORE_LIBRARY_CONFIGS)),
      inject(CORE_FORM_STORE),
    );
    this.formSelected$.pipe(takeUntilDestroyed()).subscribe((form) => {
      this.libraryService.setActiveLibrary(form?.libraryId ?? null);
      if (form) this.panelService.setActiveLHSPanel('fields');
    });
  }

  setMouseEnteredField(fieldId: string): void {
    this.mouseInsideIds.set([...this.mouseInsideIds(), fieldId]);
  }

  setMouseLeftField(fieldId: string): void {
    const ids = this.mouseInsideIds();
    const index = ids.lastIndexOf(fieldId);
    if (index !== -1) {
      this.mouseInsideIds.set(ids.toSpliced(index, 1));
    }
  }

  setActiveFormDisplayMode(mode: 'form' | 'preview' | 'json'): void {
    this.activeFormDisplayModeSrc.set(mode);
  }

  getAddOptions(info: FieldInfo): CoreAddFieldOption[] {
    return info.isParent
      ? this.fieldService.activeFieldCategoryOptions().map((category) => ({
          label: category.displayName,
          items: category.children.map((child) => ({
            label: child.displayName,
            type: child.name,
            command: () => this.addField(child.name, info.id),
          })),
        }))
      : [];
  }
  getReplaceOptions(info: FieldInfo): CoreAddFieldOption[] {
    const currentType = this.getField(info.id)?.type;

    return this.fieldService
      .activeFieldCategoryOptions()
      .map((category) => ({
        label: category.displayName,
        items: category.children
          .filter((child) => child.name !== currentType)
          .map((child) => ({
            label: child.displayName,
            type: child.name,
            command: () => this.replaceField(child.name, info.id),
          })),
      }))
      .filter((category) => category.items.length > 0);
  }
}
