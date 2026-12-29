/** 注册与注册结果认证增强纯 Schema 配方（bare 无壳路由，公开路由白名单由宿主 schema.ts loginRoutes 提供）。 */

import type { SchemaRec } from './benchmark-shared'

export function buildRegisterPage(): SchemaRec {
  return {
    type: 'page',
    title: 'ProDemo.register.title',
    className: 'pro-page-register',
    body: [
      { type: 'alert', level: 'info', body: 'Vamis Pro 账号注册演示（演示环境账号与密码只保存在内存，不写日志明文密码）。演示已占用账号：admin。' },
      {
        type: 'form',
        name: 'registerForm',
        className: 'register-form',
        wrapWithPanel: false,
        mode: 'normal',
        api: {
          method: 'post',
          url: '/api/pro-mock/benchmark/register',
          dataType: 'json',
          data: {
            username: '${username}',
            phone: '${phone}',
            password: '${password}',
            confirmPassword: '${confirmPassword}',
            smsCode: '${smsCode}',
          },
        },
        redirect: '/register-result?account=${username}',
        body: [
          { type: 'input-text', name: 'username', label: '注册账号', required: true, placeholder: '4-20 位字母开头，如 demo_user01' },
          { type: 'input-text', name: 'phone', label: '手机号', required: true, validations: { isPhoneNumber: true }, validationErrors: { isPhoneNumber: '请输入合法手机号' } },
          {
            type: 'input-password',
            name: 'password',
            label: '登录密码',
            required: true,
            minLength: 8,
            validations: { matchRegexp1: '^[A-Za-z0-9]{8,32}$' },
            validationErrors: { matchRegexp1: '密码需为 8-32 位字母或数字' },
          },
          {
            type: 'input-password',
            name: 'confirmPassword',
            label: '确认密码',
            required: true,
            validations: { equalsField: 'password' },
            validationErrors: { equalsField: '两次输入的密码不一致' },
          },
          {
            type: 'group',
            label: '短信验证码',
            body: [
              { type: 'input-text', name: 'smsCode', label: '短信验证码', required: true, placeholder: '任意 4-8 位数字（演示）', columnRatio: 7 },
              {
                type: 'button',
                label: '获取验证码',
                actionType: 'ajax',
                api: { method: 'post', url: '/api/pro-mock/benchmark/sms-code', dataType: 'json' },
                countDown: 60,
                countDownTpl: '${timeLeft}s 后重发',
                className: 'register-sms-btn',
                columnRatio: 5,
              },
            ],
          },
          { type: 'submit', label: '提交注册', level: 'primary', className: 'register-submit-btn' },
        ],
      },
    ],
  }
}

export function buildRegisterResultPage(): SchemaRec {
  return {
    type: 'page',
    title: 'ProDemo.registerResult.title',
    className: 'pro-page-register-result',
    body: [
      { type: 'alert', level: 'success', body: '账号注册成功（演示结果页）' },
      { type: 'property', mode: 'table', column: 1, items: [
        { label: '注册账号', content: '${query.account}' },
      ] },
      { type: 'tpl', className: 'register-result-account', tpl: '注册成功账号：${query.account}' },
      { type: 'button', label: '返回登录', actionType: 'url', url: '/login', level: 'primary', className: 'register-back-login-btn' },
    ],
  }
}
