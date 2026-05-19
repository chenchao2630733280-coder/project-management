import React from 'react';
import { Space, Input, Select, DatePicker, Button } from 'antd';
import { SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';

export interface FilterField {
  name: string;
  label: string;
  type: 'search' | 'select' | 'dateRange';
  placeholder?: string;
  options?: { value: string | number; label: string }[];
  showSearch?: boolean;
  width?: number;
}

interface FilterBarProps {
  fields: FilterField[];
  filters: Record<string, string | number>;
  onFilterChange: (filters: Record<string, string | number>) => void;
  extra?: React.ReactNode;
}

const FilterBar: React.FC<FilterBarProps> = ({ fields, filters, onFilterChange, extra }) => {
  const [, setSearchParams] = useSearchParams();

  const handleChange = (name: string, value: string | number | null) => {
    const newFilters = { ...filters };
    if (value === null || value === undefined || value === '') {
      delete newFilters[name];
    } else {
      newFilters[name] = value;
    }
    onFilterChange(newFilters);

    const params = new URLSearchParams();
    Object.entries(newFilters).forEach(([k, v]) => {
      if (v !== undefined && v !== '') params.set(k, String(v));
    });
    setSearchParams(params, { replace: true });
  };

  const handleReset = () => {
    onFilterChange({});
    setSearchParams({}, { replace: true });
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
      <Space wrap>
        {fields.map(field => {
          switch (field.type) {
            case 'search':
              return (
                <Input
                  key={field.name}
                  placeholder={field.placeholder || '搜索...'}
                  prefix={<SearchOutlined />}
                  allowClear
                  style={{ width: field.width || 200 }}
                  value={String(filters[field.name] || '')}
                  onChange={e => handleChange(field.name, e.target.value)}
                />
              );
            case 'select':
              return (
                <Select
                  key={field.name}
                  placeholder={field.placeholder || field.label}
                  allowClear
                  showSearch={field.showSearch}
                  optionFilterProp="label"
                  style={{ width: field.width || 140 }}
                  value={(filters[field.name] as string | number) || undefined}
                  onChange={v => handleChange(field.name, v ?? '')}
                  options={field.options}
                />
              );
            case 'dateRange':
              return (
                <DatePicker.RangePicker
                  key={field.name}
                  placeholder={['开始日期', '结束日期']}
                  onChange={dates => {
                    handleChange(field.name, dates?.[0]?.toISOString() || '');
                    if (dates?.[1]) {
                      handleChange(`${field.name}_end`, dates[1].toISOString());
                    } else {
                      handleChange(`${field.name}_end`, '');
                    }
                  }}
                />
              );
            default:
              return null;
          }
        })}
        <Button icon={<ReloadOutlined />} onClick={handleReset}>重置</Button>
      </Space>
      {extra && <div>{extra}</div>}
    </div>
  );
};

export default FilterBar;

export function useFiltersFromURL(): Record<string, string | number> {
  const [searchParams] = useSearchParams();
  const filters: Record<string, string | number> = {};
  searchParams.forEach((value, key) => {
    filters[key] = value;
  });
  return filters;
}
