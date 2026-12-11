/*
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package graphs.dynamic;

// --8<-- [start:custom-execution-ids]
import com.fasterxml.jackson.core.type.TypeReference;
import com.google.adk.workflow.Edge;
import com.google.adk.workflow.FunctionNode;
import com.google.adk.workflow.FunctionNodes;
import com.google.adk.workflow.RunNodeConfig;
import com.google.adk.workflow.Start;
import com.google.adk.workflow.Workflow;
import io.reactivex.rxjava3.core.Flowable;
import io.reactivex.rxjava3.schedulers.Schedulers;
import java.util.List;

public final class CustomRunIds {

  public record Product(String sku, int quantity) {}

  public record Order(String orderId, List<Product> cartItems) {}

  /** Stands in for fetching orders from your own data source. */
  private static List<Order> getOrders() {
    return List.of(
        new Order("a91", List.of(new Product("keyboard", 1), new Product("mouse", 1))),
        new Order("b02", List.of(new Product("monitor", 1))),
        new Order("c73", List.of(new Product("dock", 1), new Product("cable", 2))));
  }

  public static Workflow create() {
    // Processes a single order.
    FunctionNode<Order, String> processOrder =
        FunctionNodes.of(
            "process_order",
            Order.class,
            String.class,
            (ctx, order) -> "processed " + order.orderId());

    FunctionNode<Void, List<String>> processAllOrders =
        FunctionNodes.builder(Void.class, new TypeReference<List<String>>() {})
            .name("process_all_orders")
            .rerunOnResume(true)
            .body(
                (ctx, unused) -> {
                  List<Order> orders = getOrders();
                  return Flowable.fromIterable(orders)
                      .concatMapEager(
                          order ->
                              // Supply a custom runId via RunNodeConfig.
                              // Custom runIds must contain at least one non-digit character
                              // and must not contain '/', '@', or '.'.
                              ctx.runNode(
                                      processOrder,
                                      order,
                                      RunNodeConfig.builder()
                                          .runId("order-" + order.orderId())
                                          .build())
                                  .subscribeOn(Schedulers.io())
                                  .toFlowable())
                      .map(Object::toString)
                      .toList()
                      .blockingGet();
                })
            .build();

    return Workflow.builder()
        .name("root_agent")
        .edges(new Edge(Start.INSTANCE, processAllOrders))
        .build();
  }

  private CustomRunIds() {}
}
// --8<-- [end:custom-execution-ids]
