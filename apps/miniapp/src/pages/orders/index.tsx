import { View, Text, Button } from "@tarojs/components";
import { orderStatusMeta, userOrderPrimaryActionMap, userOrderStatusHints } from "@ai-worker-market/shared";
import "./index.scss";

const order = {
  orderNo: "ORD-10001",
  taskName: "商品详情页文案生成",
  providerName: "AI 电商运营助理",
  amount: "¥39",
  status: "paid" as const
};

export default function OrdersPage() {
  const action = userOrderPrimaryActionMap[order.status];

  return (
    <View className="page">
      <View className="orderCard">
        <Text className="orderNo">{order.orderNo}</Text>
        <Text className="taskName">{order.taskName}</Text>
        <Text className="provider">{order.providerName}</Text>
        <View className="metaRow">
          <Text className="amount">{order.amount}</Text>
          <Text className="status">{orderStatusMeta[order.status].label}</Text>
        </View>
        <Text className="hint">{userOrderStatusHints[order.status]}</Text>
        {action ? <Button className="primaryButton">{action === "submit_requirement" ? "提交需求" : "继续处理"}</Button> : null}
      </View>
    </View>
  );
}
