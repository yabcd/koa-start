import { IRouterContext } from 'koa-router'
import { request, summary, query, tagsAll } from 'koa-swagger-decorator'

export default class GeneralController {
  @request('get', '')
  async hello(ctx: IRouterContext) {
    ctx.body = `Hello Koa`
  }
}
export const generalController = new GeneralController()
