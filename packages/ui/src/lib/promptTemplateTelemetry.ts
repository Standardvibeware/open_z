// FORK(open_z): 提示词模板点击上报已随遥测栈删除，保留 no-op。
export function reportPromptTemplateClick(
  _platform: unknown,
  _params: {
    templateId: string;
    templateName: string;
    templatePrompt: string;
  },
): Promise<void> {
  return Promise.resolve();
}
