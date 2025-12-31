import { createNativeStackNavigator } from "@react-navigation/native-stack";
import WelcomeScreen from "../screens/WelcomeScreen";
import HomeScreen from "../screens/HomeScreen";

export type RootStackParamList = {
    Welcome: undefined;
    Home: { mode: "guest" | "auth" };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
    return (
        <Stack.Navigator>
            <Stack.Screen
                name="Welcome"
                component={WelcomeScreen}
                options={{ title: "Deaf Social" }}
            />
            <Stack.Screen name="Home" component={HomeScreen} />
        </Stack.Navigator>
    );
}