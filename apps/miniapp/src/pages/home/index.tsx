import { View, Text, Button } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { miniappHomeModel } from "../../services/mockTasks";
import "./index.scss";

export default function HomePage() {
  return (
    <View className="page">
      <View className="hero">
        <Text className="eyebrow">任务型数字员工</Text>
        <Text className="title">按任务雇佣 AI 数字员工</Text>
        <Text className="summary">选择具体任务，下单后提交需求，平台负责交付、售后和结算。</Text>
      </View>

      <View className="statusBox">
        <Text className="statusLabel">{miniappHomeModel.sampleOrderStatus.label}</Text>
        <Text className="statusHint">{miniappHomeModel.sampleOrderStatus.hint}</Text>
      </View>

      <View className="section">
        <Text className="sectionTitle">首批任务类目</Text>
        {miniappHomeModel.categories.map((category) => (
          <View className="category" key={category.key}>
            <Text className="categoryName">{category.name}</Text>
            <Text className="categoryTasks">{category.exampleTasks.join(" / ")}</Text>
          </View>
        ))}
      </View>

      <View className="section">
        <Text className="sectionTitle">推荐数字员工</Text>
        {miniappHomeModel.workers.map((worker) => (
          <View className="worker" key={worker.name}>
            <View>
              <Text className="workerName">{worker.name}</Text>
              <Text className="workerTask">{worker.taskName}</Text>
              <Text className="delivery">{worker.deliveryTime}</Text>
            </View>
            <Text className="price">{worker.price}</Text>
          </View>
        ))}
      </View>

      <Button className="primaryButton" onClick={() => Taro.navigateTo({ url: "/pages/orders/index" })}>
        查看我的订单
      </Button>
    </View>
  );
}
