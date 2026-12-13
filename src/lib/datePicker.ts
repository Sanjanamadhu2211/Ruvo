import { dateOrToday } from './dates';

export interface NativeDatePickerModule {
  pickDate(initialDate: string): Promise<string | null>;
}

export interface DatePicker {
  pickDate(currentValue: string): Promise<string | null>;
}

function resolveNativeModule(): NativeDatePickerModule | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { NativeModules } = require('react-native');
    return NativeModules?.RuvoDatePicker;
  } catch {
    return undefined;
  }
}

export function createDatePicker(customModule?: NativeDatePickerModule): DatePicker {
  return {
    async pickDate(currentValue: string): Promise<string | null> {
      const module = customModule ?? resolveNativeModule();
      if (!module || typeof module.pickDate !== 'function') {
        throw new Error('Native date picker module is not available on this platform.');
      }
      return module.pickDate(dateOrToday(currentValue));
    },
  };
}

export const defaultDatePicker = createDatePicker();
