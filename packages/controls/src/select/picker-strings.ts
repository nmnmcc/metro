/** Built-in strings for the phone picker pages. Pass the matching props to override them for other languages. */
export interface PickerStrings {
  /** Full-screen page titles (Metro shows them in capitals where the script has case). */
  readonly chooseDate: string;
  readonly chooseTime: string;
  readonly chooseItem: string;
  /** Bottom bar commands. */
  readonly done: string;
  readonly cancel: string;
  readonly more: string;
}

const english: PickerStrings = {
  chooseDate: "CHOOSE DATE",
  chooseTime: "CHOOSE TIME",
  chooseItem: "CHOOSE AN ITEM",
  done: "done",
  cancel: "cancel",
  more: "more",
};

const strings: Readonly<Partial<Record<string, PickerStrings>>> = {
  en: english,
  zh: {
    chooseDate: "選擇日期",
    chooseTime: "選擇時間",
    chooseItem: "選擇項目",
    done: "完成",
    cancel: "取消",
    more: "更多",
  },
  "zh-Hans": {
    chooseDate: "选择日期",
    chooseTime: "选择时间",
    chooseItem: "选择项目",
    done: "完成",
    cancel: "取消",
    more: "更多",
  },
  ar: {
    chooseDate: "اختيار التاريخ",
    chooseTime: "اختيار الوقت",
    chooseItem: "اختيار عنصر",
    done: "تم",
    cancel: "إلغاء",
    more: "المزيد",
  },
};

/** Strings for `locale`, falling back by language and then to English. */
export function pickerStrings(locale: string): PickerStrings {
  const { language, script } = new Intl.Locale(locale).maximize();
  const key = language === "zh" && script === "Hans" ? "zh-Hans" : language;
  return strings[key] ?? english;
}
