import { ScrollView } from "react-native";
import { Button, List, Modal, Portal, Text, TextInput, useTheme } from "react-native-paper";
import { PlacePrediction } from "@/api/places";
import { commonStyles } from "@/styles/common";

type Props = {
    visible: boolean;
    onDismiss: () => void;
    locationQuery: string;
    onChangeQuery: (value: string) => void;
    results: PlacePrediction[];
    onSelectPlace: (result: PlacePrediction) => void;
    loadingPlaces: boolean;
    loadingDetails: boolean;
};

export function LocationSearchModal({
    visible,
    onDismiss,
    locationQuery,
    onChangeQuery,
    results,
    onSelectPlace,
    loadingPlaces,
    loadingDetails,
}: Props) {
    const theme = useTheme();

    return (
        <Portal>
            <Modal
                visible={visible}
                onDismiss={onDismiss}
                contentContainerStyle={[commonStyles.modal, { backgroundColor: theme.colors.surface }]}
            >
                <Text variant="titleLarge">Search location</Text>
                <TextInput
                    label="Search"
                    mode="outlined"
                    autoFocus
                    value={locationQuery}
                    onChangeText={onChangeQuery}
                />
                {loadingPlaces && <Text variant="bodySmall">Searching locations...</Text>}
                {loadingDetails && <Text variant="bodySmall">Loading location details...</Text>}
                <ScrollView keyboardShouldPersistTaps="handled" style={commonStyles.modalResults}>
                    {results.map((result) => (
                        <List.Item
                            key={result.placeId}
                            title={result.mainText ?? result.description}
                            description={result.secondaryText ?? result.description}
                            onPress={() => onSelectPlace(result)}
                            left={(props) => <List.Icon {...props} icon="map-marker" />}
                        />
                    ))}
                </ScrollView>
                <Button mode="text" onPress={onDismiss}>
                    Close
                </Button>
            </Modal>
        </Portal>
    );
}
