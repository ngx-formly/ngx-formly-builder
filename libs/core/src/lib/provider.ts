import {
  BUILDER_ENGINE_CONFIG,
  BuilderEngineService,
  BuilderFieldStateService as EngineFieldState,
} from '@ngx-formly/builder';
import { EnvironmentProviders, inject, makeEnvironmentProviders, signal } from '@angular/core';
import {
  ConfigOption,
  FormlyFieldConfig,
  provideFormlyConfig,
  provideFormlyCore,
} from '@ngx-formly/core';
import { CoreFieldService } from './config/core-field.service';
import { CoreLibraryService } from './config/core-library.service';
import { defaultTypeOption } from './config/library';
import { vanillaLibraryConfig } from './config/vanilla/vanilla.library';
import {
  CORE_EDITOR_CONFIG,
  CORE_FORM_TEMPLATES,
  CORE_LIBRARY_CONFIGS,
  CoreEditorConfig,
  FormlyBuilderConfig,
  LibraryConfig,
} from './config/types';
import { BuilderFieldStateService } from './editor/builder-field-state.service';
import { coreEngineConfig, CoreFormService } from './editor/core-form.service';
import { DNDService } from './editor/dnd.service';
import { PanelService } from './editor/panel.service';
import { FieldPresetDialogService } from './field-preset/field-preset-dialog.service';
import { CoreFieldWrapper } from './formly/field-wrapper';
import { FieldInfo } from './model/types';
import { tailwindConfig } from './panel/styling-panel/config/tailwind';
import { CORE_STYLES_CONFIG, StylesConfig } from './panel/styling-panel/types';
import { LocalFormStoreService } from './persistence/local-form-store.service';
import { CORE_FORM_STORE } from './persistence/types';
import { ArrayTableDialogService } from './properties/array/array-table-dialog.service';
import { ExpressionDialogService } from './properties/expressions/expression-dialog.service';
import { MarkdownDialogService } from './properties/markdown/markdown-dialog.service';
import { CORE_THEME } from './theme';

export function provideCore(styles: StylesConfig = tailwindConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    CoreFormService,
    { provide: BuilderEngineService, useExisting: CoreFormService },
    {
      provide: BUILDER_ENGINE_CONFIG,
      useFactory: () => coreEngineConfig(inject(CORE_EDITOR_CONFIG), inject(CORE_LIBRARY_CONFIGS)),
    },
    CoreFieldService,
    {
      provide: CORE_STYLES_CONFIG,
      useValue: styles,
    },
    PanelService,
    FieldPresetDialogService,
    ExpressionDialogService,
    MarkdownDialogService,
    ArrayTableDialogService,
    DNDService,
    BuilderFieldStateService,
    { provide: EngineFieldState, useExisting: BuilderFieldStateService },
  ]);
}

export function provideCoreTheme(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: CORE_THEME,
      useFactory: () => signal('light'),
    },
  ]);
}

export function provideCoreConfig(
  libraryConfig: LibraryConfig[] = [],
  autoSave = false,
  overrides: Partial<
    Pick<
      CoreEditorConfig,
      'editorType' | 'autoSaveDelay' | 'showSettings' | 'editableSettings' | 'styleValues'
    >
  > = {},
): EnvironmentProviders {
  const editorConfig: CoreEditorConfig = {
    editorType: overrides.editorType ?? 'form-editor',
    defaultTypeOption,
    autoSave,
    autoSaveDelay: overrides.autoSaveDelay,
    showSettings: overrides.showSettings ?? true,
    editableSettings: overrides.editableSettings ?? false,
    styleValues: overrides.styleValues,
  };
  const formlyConfig: ConfigOption = {
    wrappers: [{ name: 'core-field', component: CoreFieldWrapper }],
    extensions: [
      {
        name: 'core-field',
        extension: {
          postPopulate(field: FormlyFieldConfig & { _info?: FieldInfo }) {
            if (field._info) {
              // Ensure there is one instance of 'core-field' wrapper
              if (field.wrappers) {
                field.wrappers = field.wrappers.includes('core-field')
                  ? field.wrappers
                  : ['core-field', ...field.wrappers];
              } else {
                field.wrappers = ['core-field'];
              }
            }
          },
        },
      },
    ],
  };

  return makeEnvironmentProviders([
    {
      provide: CORE_EDITOR_CONFIG,
      useValue: editorConfig,
    },
    {
      provide: CORE_LIBRARY_CONFIGS,
      useValue: [vanillaLibraryConfig, ...libraryConfig],
    },
    CoreLibraryService,
    provideFormlyConfig(formlyConfig),
  ]);
}

/** Configures an embeddable Formly Builder and its isolated Formly runtime. */
export function provideFormlyBuilder(config: FormlyBuilderConfig = {}): EnvironmentProviders {
  const formStore = config.formStore ?? LocalFormStoreService;

  return makeEnvironmentProviders([
    provideFormlyCore(),
    provideCore(config.styles),
    provideCoreConfig(config.libraries, config.autoSave, {
      editorType: config.editorType,
      autoSaveDelay: config.autoSaveDelay,
      showSettings: config.showSettings,
      editableSettings: config.editableSettings,
      styleValues: config.styleValues,
    }),
    { provide: CORE_FORM_TEMPLATES, useValue: config.formTemplates ?? null },
    {
      provide: CORE_FORM_STORE,
      useClass: formStore,
    },
  ]);
}

export { provideFormStore, provideLocalFormStore } from '@ngx-formly/builder';
