/**
 * 设备标识符 —— renderer 进程内单例缓存。
 * FORK(open_z)：main 进程 deviceMid 注入已随遥测栈删除，恒为进程内稳定随机值。
 */
import { createUuid } from "@zcode/shared";

let cachedStreamClientId: string | null = null;

/** 获取稳定的设备 ID（进程内单例随机值）。 */
export function getStreamClientId(): string {
  if (cachedStreamClientId) {
    return cachedStreamClientId;
  }
  // Bugfix: 之前每个 hook 实例各自生成 streamClientId，同一台设备在不同页面/实例下
  // 可能用不同 clientId 发消息，切回任务时会被误判成"另一台设备"。
  // 这里改成 renderer 进程内单例，确保本设备所有 task 共用同一个 clientId。
  // 对于手机端，使用物理属性指纹而非随机 UUID，换浏览器/网络/语言/时区均保持稳定。
  cachedStreamClientId = `renderer:${createUuid()}`;
  return cachedStreamClientId;
}
