import { Text, TextInput, type TextInputProps, View } from 'react-native';
import { Control, Controller, type FieldValues, type Path } from 'react-hook-form';

interface Props<T extends FieldValues> extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  rules?: object;
  error?: string;
}

export function FormField<T extends FieldValues>({
  control,
  name,
  label,
  rules,
  error,
  ...inputProps
}: Props<T>) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-text">{label}</Text>
      <Controller
        control={control}
        name={name}
        rules={rules}
        render={({ field: { value, onChange, onBlur } }) => (
          <TextInput
            value={value == null ? '' : String(value)}
            onChangeText={onChange}
            onBlur={onBlur}
            placeholderTextColor="#737373"
            className={`rounded-lg border bg-surface px-3 py-3 text-text ${
              error ? 'border-danger' : 'border-border'
            }`}
            {...inputProps}
          />
        )}
      />
      {error ? <Text className="text-xs text-danger">{error}</Text> : null}
    </View>
  );
}
