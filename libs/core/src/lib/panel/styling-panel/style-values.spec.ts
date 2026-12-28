import { TestBed } from '@angular/core/testing';
import { isLayoutRow } from '@ngx-formly/builder';
import { beforeEach, describe, expect, it } from 'vitest';
import { VANILLA_LIBRARY_ID } from '../../config/vanilla/vanilla.library';
import { CoreFormService } from '../../editor/core-form.service';
import { provideFormlyBuilder } from '../../provider';
import { tailwindConfig } from './config/tailwind';
import { applyStyleValues, defaultStyleValues } from './style-values';
import { StylingOption } from './styling-option';
import { BreakpointAffix, ClassType, StylesConfig } from './types';

const options = (styles: StylesConfig) =>
  [...styles.className, ...styles.fieldGroupClassName].flatMap((category) => category.options);
const option = (styles: StylesConfig, value: string) =>
  options(styles).find((o) => o.value === value)!;

describe('style values', () => {
  it('tags each Tailwind size, margin, gap and padding option with its own list', () => {
    const tagged = options(tailwindConfig).filter((o) => o.valueList);
    const list = (value: string) => option(tailwindConfig, value).valueList;

    expect(list('h')).toBe('height');
    expect(list('mx')).toBe('marginX');
    expect(list('gap-y')).toBe('gapY');
    expect(list('pr')).toBe('paddingRight');
    expect(tagged.length).toBe(19);
    expect(new Set(tagged.map((o) => o.valueList)).size).toBe(19);
    expect(list('items')).toBeUndefined();
  });

  it('applies a list as whole classes', () => {
    const styles = applyStyleValues(tailwindConfig, {
      marginX: [{ value: 'mx-4', label: 'Small' }, { value: 'my-space' }],
    });
    const marginX = options(styles).find((o) => o.classPrefix === 'mx')!;

    expect(marginX.value).toBeUndefined();
    expect(marginX.variants).toEqual(['mx-4', 'my-space']);
    expect(marginX.variantLabels).toEqual({ 'mx-4': 'Small' });
    expect(option(styles, 'm')).toBe(option(tailwindConfig, 'm'));
  });

  it('shows the value when a label is empty', () => {
    const styles = applyStyleValues(tailwindConfig, { margin: [{ value: 'm-4', label: '' }] });
    expect(options(styles).find((o) => o.classPrefix === 'm')!.variantLabels).toEqual({});
  });

  it('leaves untagged options and lists not given unchanged', () => {
    const styles = applyStyleValues(tailwindConfig, { margin: [] });

    expect(options(styles).find((o) => o.classPrefix === 'm')!.variants).toEqual([]);
    expect(option(styles, 'p')).toBe(option(tailwindConfig, 'p'));
    expect(option(styles, 'items')).toBe(option(tailwindConfig, 'items'));
    expect(applyStyleValues(tailwindConfig, {})).toBe(tailwindConfig);
  });

  it('does not change the given config', () => {
    const before = JSON.stringify(tailwindConfig);
    applyStyleValues(tailwindConfig, { height: [{ value: 'h-4' }] });
    expect(JSON.stringify(tailwindConfig)).toBe(before);
  });

  it('reads the starting lists as whole classes', () => {
    const defaults = defaultStyleValues(tailwindConfig);

    expect(Object.keys(defaults)).toEqual([
      'height',
      'width',
      'margin',
      'marginX',
      'marginY',
      'marginTop',
      'marginBottom',
      'marginLeft',
      'marginRight',
      'gap',
      'gapX',
      'gapY',
      'padding',
      'paddingX',
      'paddingY',
      'paddingTop',
      'paddingBottom',
      'paddingLeft',
      'paddingRight',
    ]);
    expect(defaults.height![0]).toEqual({ value: 'h-0', label: '0 · 0rem' });
    expect(defaults.height).toContainEqual({ value: 'h-full' });
    expect(defaults.marginTop![0]).toEqual({ value: 'mt-0', label: '0 · 0rem' });
    expect(defaults.margin!.length).toBe(option(tailwindConfig, 'm').variants.length);
  });

  it('ignores lists for configs without prefix breakpoints', () => {
    const styles = { ...tailwindConfig, breakpointAffix: BreakpointAffix.INFIX };

    expect(applyStyleValues(styles, { height: [{ value: 'h-4' }] })).toBe(styles);
    expect(defaultStyleValues(styles)).toEqual({});
  });

  it('offers no list for a config without tagged options', () => {
    expect(
      defaultStyleValues({ ...tailwindConfig, className: [], fieldGroupClassName: [] }),
    ).toEqual({});
  });
});

describe('CoreFormService.styles', () => {
  beforeEach(() => localStorage.clear());

  it('rejects a host list that takes a class from a fixed layout option', () => {
    TestBed.configureTestingModule({
      providers: [provideFormlyBuilder({ styleValues: { gap: [{ value: 'grid' }] } })],
    });
    expect(() => TestBed.inject(CoreFormService)).toThrow(
      '"grid" is offered by both System and Gap.',
    );
  });

  it('rejects the row marker even when a breakpoint supplies part of the class', () => {
    const [base, sm] = tailwindConfig.breakpoints;
    const styles = { ...tailwindConfig, breakpoints: [base, { ...sm, value: 'formly-' }] };
    TestBed.configureTestingModule({
      providers: [
        provideFormlyBuilder({ styles, styleValues: { padding: [{ value: 'builder-row' }] } }),
      ],
    });
    expect(() => TestBed.inject(CoreFormService)).toThrow(
      '"formly-builder-row" is reserved for layout rows.',
    );
  });

  const customGap: StylesConfig = {
    ...tailwindConfig,
    fieldGroupClassName: [
      {
        name: 'Gap',
        options: [{ name: 'Gap', value: 'formly-builder', valueList: 'gap', variants: ['row'] }],
      },
    ],
  };

  it('rejects a custom catalogue that offers the row marker without list overrides', () => {
    TestBed.configureTestingModule({ providers: [provideFormlyBuilder({ styles: customGap })] });
    expect(() => TestBed.inject(CoreFormService)).toThrow(
      '"formly-builder-row" is reserved for layout rows.',
    );
  });

  it('keeps groups and generated rows distinct when changing Gap and removing fields', () => {
    const styleValues = { gap: [{ value: 'formly-builder-wide' }] };
    TestBed.configureTestingModule({
      providers: [provideFormlyBuilder({ styles: customGap, styleValues })],
    });
    const forms = TestBed.inject(CoreFormService);
    forms
      .addForm$(
        'Layout',
        [
          { type: 'formly-group', fieldGroup: [] },
          { type: 'input', key: 'first' },
          { type: 'input', key: 'last' },
        ],
        {},
        VANILLA_LIBRARY_ID,
      )
      .subscribe();
    const [group, first, last] = forms.activeRootFieldIds();
    const fixture = TestBed.createComponent(StylingOption);
    fixture.componentRef.setInput('classType', ClassType.FIELD_GROUP_CLASS_NAME);
    fixture.componentRef.setInput('option', forms.styles().fieldGroupClassName[0].options[0]);
    fixture.componentRef.setInput('breakpoint', customGap.breakpoints[0]);
    fixture.componentInstance.fieldChange.subscribe((change) => forms.modifyActiveField(change));

    forms.setActiveField(group);
    fixture.componentInstance.selectVariant('formly-builder-wide');
    forms.dropField(first, 'right', { fieldId: last });
    expect(forms.getField(group)?.fieldGroupClassName).toBe('formly-builder-wide');
    const row = forms.activeRootFieldIds()[1];
    forms.setActiveField(row);
    fixture.componentInstance.selectVariant('formly-builder-wide');
    expect(isLayoutRow(forms.getField(row))).toBe(true);
    expect(forms.getField(row)?.fieldGroupClassName).toContain('formly-builder-wide');

    forms.removeField(first);
    forms.removeField(last);
    expect(forms.activeRootFieldIds()).toEqual([group]);
  });

  it.each([
    { styleValues: { gap: [{ value: 'sm-p-4' }] }, owner: 'Gap' },
    { styleValues: { padding: [{ value: 'p-4' }, { value: 'sm-p-4' }] }, owner: 'Padding' },
  ])('rejects a default $owner class that also selects SM Padding', ({ styleValues, owner }) => {
    const [base, sm] = tailwindConfig.breakpoints;
    const styles = { ...tailwindConfig, breakpoints: [base, { ...sm, value: 'sm-' }] };
    TestBed.configureTestingModule({
      providers: [provideFormlyBuilder({ styles, styleValues })],
    });
    expect(() => TestBed.inject(CoreFormService)).toThrow(
      `"sm-p-4" is offered by both ${owner} (Default) and Padding (SM).`,
    );
  });

  it('allows the same class on Self and Children and respects the host catalogue', () => {
    const styles = {
      ...tailwindConfig,
      fieldGroupClassName: tailwindConfig.fieldGroupClassName.slice(1),
    };
    TestBed.configureTestingModule({
      providers: [
        provideFormlyBuilder({
          styles,
          styleValues: {
            height: [{ value: 'compact' }],
            gap: [{ value: 'compact' }, { value: 'grid' }],
          },
        }),
      ],
    });
    const lists = defaultStyleValues(TestBed.inject(CoreFormService).styles());
    expect(lists.height).toEqual([{ value: 'compact' }]);
    expect(lists.gap).toEqual([{ value: 'compact' }, { value: 'grid' }]);
  });

  it('follows the host lists and later settings updates', () => {
    TestBed.configureTestingModule({
      providers: [provideFormlyBuilder({ styleValues: { height: [{ value: 'h-8' }] } })],
    });
    const forms = TestBed.inject(CoreFormService);
    const listed = (prefix: string) =>
      options(forms.styles()).find((o) => o.classPrefix === prefix)!;
    expect(listed('h').variants).toEqual(['h-8']);
    expect(option(forms.styles(), 'm')).toBe(option(tailwindConfig, 'm'));

    forms
      .updateSettings$({ ...forms.settings(), styleValues: { margin: [{ value: 'm-2' }] } })
      .subscribe();
    expect(listed('h').variants).toEqual(['h-8']);
    expect(listed('m').variants).toEqual(['m-2']);
  });

  it('uses the host styles config without lists', () => {
    TestBed.configureTestingModule({ providers: [provideFormlyBuilder()] });
    expect(TestBed.inject(CoreFormService).styles()).toBe(tailwindConfig);
  });
});
