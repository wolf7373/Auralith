import message from 'antd/es/message'

export const toast = {
  success: (content: string) => {
    message.success(content)
  },
  error: (content: string) => {
    message.error(content)
  },
  info: (content: string) => {
    message.info(content)
  },
  warning: (content: string) => {
    message.warning(content)
  },
}

