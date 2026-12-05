import 'reflect-metadata'
import { Controller, Get, HttpCode, Inject, Module, Post } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { ExpressAdapter } from '@nestjs/platform-express'
import { defineAppProfile } from 'runwarm'

class OrdersStore {
  orders = []
}

class OrdersController {
  constructor(store) {
    this.store = store
  }

  list() {
    return this.store.orders
  }

  create() {
    const orders = this.store.orders
    const order = { id: orders.length + 1 }
    orders.push(order)
    return order
  }
}

// Apply Nest decorators explicitly so the benchmark can load the same JavaScript
// in bare Node workers and in TAP test processes.
Inject(OrdersStore)(OrdersController, undefined, 0)
const list = Object.getOwnPropertyDescriptor(OrdersController.prototype, 'list')
const create = Object.getOwnPropertyDescriptor(OrdersController.prototype, 'create')
Get()(OrdersController.prototype, 'list', list)
Post()(OrdersController.prototype, 'create', create)
HttpCode(200)(OrdersController.prototype, 'create', create)
Controller('orders')(OrdersController)

class OrdersModule {}
Module({ controllers: [OrdersController], providers: [OrdersStore] })(OrdersModule)

export default defineAppProfile({
  async start() {
    const app = await NestFactory.create(OrdersModule, new ExpressAdapter(), {
      abortOnError: false,
      logger: false,
    })
    try {
      await app.listen(0, '127.0.0.1')
      return { app, store: app.get(OrdersStore), url: await app.getUrl() }
    } catch (error) {
      await app.close()
      throw error
    }
  },
  reset({ store }) {
    store.orders.length = 0
  },
  stop({ app }) {
    return app.close()
  },
})
