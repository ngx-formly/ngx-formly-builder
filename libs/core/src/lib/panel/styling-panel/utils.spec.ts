import { describe, expect, it } from 'vitest';
import { BreakpointAffix, ClassType, StyleOptionConfig, StylesConfig } from './types';
import {
  findVariant,
  formatVariant,
  hasClass,
  removeInvalidDependencies,
  removeOptionClasses,
} from './utils';

const option: StyleOptionConfig = {
  name: 'Width',
  value: 'w',
  variants: ['1', '1.5', '1/2', '4', '8', '[2px]', 'a+b'],
};
const defaultBreakpoint = { name: 'Default', description: '', value: '' };
const sm = { name: 'Small', description: '', value: 'sm:' };
const config: StylesConfig = {
  breakpointAffix: BreakpointAffix.PREFIX,
  breakpoints: [defaultBreakpoint, sm],
  className: [],
  fieldGroupClassName: [],
};
const self = ClassType.CLASS_NAME;

describe('styling class tokens', () => {
  it.each(Object.values(BreakpointAffix))('round trips exact %s variants', (affix) => {
    const breakpoint = { ...defaultBreakpoint, value: 'sm:' };
    for (const variant of option.variants) {
      const token = formatVariant(variant, option, breakpoint, affix);
      expect(findVariant(`custom ${token} other`, option, breakpoint, affix)).toBe(variant);
      expect(
        removeOptionClasses(
          `custom ${token} other`,
          option,
          breakpoint,
          { ...config, breakpointAffix: affix },
          self,
        ),
      ).toBe('custom other');
      expect(findVariant(`prefix${token}`, option, breakpoint, affix)).toBeUndefined();
      expect(findVariant(`${token}suffix`, option, breakpoint, affix)).toBeUndefined();
    }
  });

  it('does not interpret decimal variants as regex patterns', () => {
    expect(findVariant('w-1x5', option, defaultBreakpoint, BreakpointAffix.PREFIX)).toBeUndefined();
    expect(removeOptionClasses('w-1x5 w-1.5', option, defaultBreakpoint, config, self)).toBe(
      'w-1x5',
    );
  });

  it('preserves unrelated responsive classes and removes every conflict', () => {
    expect(
      removeOptionClasses(
        'w-4\tw-8\nw-4\fcustom\rsm:w-4 hover:sm:w-4 custom',
        option,
        defaultBreakpoint,
        config,
        self,
      ),
    ).toBe('custom sm:w-4 hover:sm:w-4 custom');
    expect(findVariant('w-8 w-4', option, defaultBreakpoint, BreakpointAffix.PREFIX)).toBe('8');
  });

  it('checks literal dependency tokens and handles empty input', () => {
    expect(hasClass('grid-cols-2 sm:grid', 'grid')).toBe(false);
    expect(hasClass('custom\tgrid\nother', 'grid')).toBe(true);
    expect(hasClass('a+b', 'a+b')).toBe(true);
    expect(findVariant('', option, defaultBreakpoint, BreakpointAffix.PREFIX)).toBeUndefined();
    expect(removeOptionClasses('', option, defaultBreakpoint, config, self)).toBe('');
  });

  it('removes chained dependencies regardless of category order and preserves parent dependencies', () => {
    const config: StylesConfig = {
      breakpointAffix: BreakpointAffix.PREFIX,
      breakpoints: [defaultBreakpoint],
      className: [
        {
          name: 'Dependencies',
          options: [
            {
              name: 'Second',
              variants: ['second'],
              dependsOn: { type: ClassType.CLASS_NAME, value: 'first' },
            },
            {
              name: 'First',
              variants: ['first'],
              dependsOn: { type: ClassType.FIELD_GROUP_CLASS_NAME, value: 'grid' },
            },
            {
              name: 'Parent',
              variants: ['child'],
              dependsOnParent: { type: ClassType.FIELD_GROUP_CLASS_NAME, value: 'grid' },
            },
          ],
        },
      ],
      fieldGroupClassName: [],
    };
    const previous = { className: 'first second child custom', fieldGroupClassName: 'grid' };
    expect(
      removeInvalidDependencies(previous, { ...previous, fieldGroupClassName: 'flex' }, config),
    ).toEqual({ className: 'child custom', fieldGroupClassName: 'flex' });
  });

  describe('options linked to a value list', () => {
    const margin: StyleOptionConfig = {
      name: 'General',
      classPrefix: 'm',
      valueList: 'margin',
      variants: ['m-4'],
    };
    const marginX: StyleOptionConfig = {
      ...margin,
      classPrefix: 'mx',
      valueList: 'marginX',
      variants: ['mx-4'],
    };

    it('protects classes offered on the same property at any supported breakpoint during cleanup', () => {
      const config: StylesConfig = {
        breakpointAffix: BreakpointAffix.PREFIX,
        breakpoints: [defaultBreakpoint, sm, { ...sm, name: 'Wide', value: 'wide-' }],
        className: [
          {
            name: 'Self',
            options: [
              {
                ...margin,
                hasBreakpoints: true,
                dependsOn: { type: ClassType.FIELD_GROUP_CLASS_NAME, value: 'grid' },
              },
              { name: 'Default only', variants: ['m-2', 'wide-m-2'] },
            ],
          },
        ],
        fieldGroupClassName: [
          { name: 'Children', options: [{ name: 'Spacing', variants: ['m-6'] }] },
        ],
      };
      const previous = { className: 'm-2 sm:m-2 wide-m-2 m-6', fieldGroupClassName: 'grid m-6' };
      expect(
        removeInvalidDependencies(previous, { ...previous, fieldGroupClassName: 'm-6' }, config),
      ).toEqual({ className: 'm-2 wide-m-2', fieldGroupClassName: 'm-6' });
    });

    it('also removes classes built from values no longer in the list', () => {
      expect(
        removeOptionClasses(
          'm-7 m-auto mx-7 sm:m-7 custom',
          margin,
          defaultBreakpoint,
          config,
          self,
        ),
      ).toBe('mx-7 sm:m-7 custom');
      expect(removeOptionClasses('m-7 sm:m-7', margin, sm, config, self)).toBe('m-7');
      expect(removeOptionClasses('m-7 mx-7', marginX, defaultBreakpoint, config, self)).toBe('m-7');
    });

    it('removes a custom class in the list', () => {
      const height: StyleOptionConfig = {
        name: 'Height',
        classPrefix: 'h',
        valueList: 'height',
        variants: ['my-height-lg', 'h-13'],
      };
      expect(
        removeOptionClasses('my-height-lg h-4 sm:h-4', height, defaultBreakpoint, config, self),
      ).toBe('sm:h-4');
    });

    it('keeps a class another option offers', () => {
      const marginY: StyleOptionConfig = {
        name: 'Vertical',
        classPrefix: 'my',
        valueList: 'marginY',
        variants: ['my-4'],
      };
      const height: StyleOptionConfig = { name: 'Height', variants: ['my-tall'] };
      expect(
        removeOptionClasses(
          'my-tall my-2',
          marginY,
          defaultBreakpoint,
          { ...config, className: [{ name: 'Self', options: [marginY, height] }] },
          self,
        ),
      ).toBe('my-tall');
    });

    it('does not confuse a value with a longer prefix', () => {
      const padding: StyleOptionConfig = {
        name: 'General',
        classPrefix: 'p',
        valueList: 'padding',
        variants: [],
      };
      expect(removeOptionClasses('p-px px-4 p-', padding, defaultBreakpoint, config, self)).toBe(
        'px-4 p-',
      );
    });

    it.each([BreakpointAffix.INFIX, BreakpointAffix.SUFFIX])(
      'keeps the classes of other breakpoints with %s breakpoints',
      (affix) => {
        // Without a colon, as in Bootstrap (`m-sm-7`), only the breakpoint list tells them apart.
        const smBootstrap = { ...sm, value: 'sm' };
        const prefixed = { ...margin, value: 'm', classPrefix: undefined };
        const small = formatVariant('7', prefixed, smBootstrap, affix);
        expect(
          removeOptionClasses(
            `m-7 ${small}`,
            prefixed,
            defaultBreakpoint,
            {
              ...config,
              breakpointAffix: affix,
              breakpoints: [defaultBreakpoint, smBootstrap],
            },
            self,
          ),
        ).toBe(small);
      },
    );

    it('keeps the classes of options with a longer prefix', () => {
      const gap: StyleOptionConfig = {
        name: 'Gap',
        classPrefix: 'gap',
        valueList: 'gap',
        variants: [],
      };
      expect(
        removeOptionClasses('gap-x-4 gap-2 gap-[1px]', gap, defaultBreakpoint, config, self),
      ).toBe('gap-x-4');
    });

    it('removes only configured values for options without a list', () => {
      expect(
        removeOptionClasses(
          'm-7 m-4',
          { name: 'General', value: 'm', variants: ['4'] },
          defaultBreakpoint,
          config,
          self,
        ),
      ).toBe('m-7');
    });
  });
});
