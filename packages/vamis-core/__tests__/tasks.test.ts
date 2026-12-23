import { describe, expect, it } from 'vitest'
import {
  taskBtnText,
  taskCanOperate,
  taskCanRetry,
  taskItems,
  taskNameLabel,
  taskRemark,
  taskRemarkLabel,
  taskRetryBtnText,
  taskStatus,
  taskInterval,
  taskStatusClass,
  taskStatusCodes,
  taskStatusLabelClass,
  taskStatusLabel,
  taskStatusText,
} from '../src/utils/tasks'

describe('tasks defaults', () => {
  it('reads items and maps status 0–5', () => {
    expect(taskItems({})).toEqual([])
    expect(taskItems({ items: [{ label: 'hive', status: 4 }] })).toEqual([{ label: 'hive', status: 4 }])
    expect(taskStatus({ status: 4 })).toBe(4)
    expect(taskStatus({ status: '2' })).toBe(2)
    expect(taskStatus({})).toBe(0)
    expect(taskStatusText({}, { status: 0 })).toBe('未开始')
    expect(taskStatusText({}, { status: 1 })).toBe('就绪')
    expect(taskStatusText({}, { status: 2 })).toBe('进行中')
    expect(taskStatusText({}, { status: 3 })).toBe('出错')
    expect(taskStatusText({}, { status: 4 })).toBe('已完成')
    expect(taskStatusText({}, { status: 5 })).toBe('出错')
    expect(taskCanOperate({ status: 1 })).toBe(true)
    expect(taskCanOperate({ status: 4 })).toBe(false)
    expect(taskCanRetry({ status: 5 })).toBe(true)
    expect(taskCanRetry({ status: 3 })).toBe(false)
    expect(taskStatusLabelClass({ status: 9 })).toBe('')
    expect(taskStatusClass({}, { status: 2 })).toBe('label-info')
    expect(
      taskStatusClass(
        { statusLabelMap: ['x0', 'x1', 'x2'] },
        { status: 2 },
      ),
    ).toBe('x2')
    expect(taskStatusCodes({})).toEqual({
      initial: 0,
      ready: 1,
      loading: 2,
      error: 3,
      finish: 4,
      canRetry: 5,
    })
    expect(
      taskStatusCodes({ readyStatusCode: 10, canRetryStatusCode: 11 }),
    ).toMatchObject({ ready: 10, canRetry: 11 })
    expect(taskInterval({})).toBe(3000)
    expect(taskInterval({ interval: 600 })).toBe(600)
    expect([0, 1, 2, 3, 4, 5].map(status => taskStatusLabelClass({ status }))).toEqual([
      'label-warning',
      'label-info',
      'label-info',
      'label-danger',
      'label-success',
      'label-danger',
    ])
  })

  it('uses column / button labels from source defaults', () => {
    expect(taskNameLabel({})).toBe('任务名称')
    expect(taskStatusLabel({})).toBe('状态')
    expect(taskRemarkLabel({})).toBe('备注说明')
    expect(taskBtnText({})).toBe('上线')
    expect(taskRetryBtnText({})).toBe('重试')
    expect(taskNameLabel({ taskNameLabel: '名称甲' })).toBe('名称甲')
    expect(taskRemark({ remark: '日志 ${who}' }, { who: '甲' })).toBe('日志 甲')
  })
})
