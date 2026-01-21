import React, { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Relationship, RelationshipType, BiologicalStatus } from '../../types/relationship';
import { Person } from '../../types/person';
import { Button, Select, Modal } from '../common';

const relationshipSchema = z.object({
  type: z.enum(['parent-child', 'spouse', 'sibling']),
  person1Id: z.string().min(1, 'Please select a person'),
  person2Id: z.string().min(1, 'Please select a person'),
  biologicalStatus: z.enum(['biological', 'adoptive', 'step', 'foster', 'unknown']),
  marriageYear: z.string().optional(),
  divorceYear: z.string().optional(),
  isCurrentSpouse: z.boolean().optional(),
  notes: z.string().optional(),
}).refine((data) => data.person1Id !== data.person2Id, {
  message: 'Cannot create a relationship with the same person',
  path: ['person2Id'],
});

type RelationshipFormData = z.infer<typeof relationshipSchema>;

interface RelationshipFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<Relationship, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  persons: Person[];
  initialData?: Relationship;
  preselectedPersonId?: string;
  isLoading?: boolean;
}

const relationshipTypeOptions = [
  { value: 'parent-child', label: 'Parent-Child' },
  { value: 'spouse', label: 'Spouse' },
  { value: 'sibling', label: 'Sibling' },
];

const biologicalStatusOptions = [
  { value: 'biological', label: 'Biological' },
  { value: 'adoptive', label: 'Adoptive' },
  { value: 'step', label: 'Step' },
  { value: 'foster', label: 'Foster' },
  { value: 'unknown', label: 'Unknown' },
];

export function RelationshipForm({
  isOpen,
  onClose,
  onSubmit,
  persons,
  initialData,
  preselectedPersonId,
  isLoading,
}: RelationshipFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<RelationshipFormData>({
    resolver: zodResolver(relationshipSchema),
    defaultValues: initialData
      ? {
          type: initialData.type,
          person1Id: initialData.person1Id,
          person2Id: initialData.person2Id,
          biologicalStatus: initialData.biologicalStatus,
          marriageYear: initialData.marriageDate?.year?.toString() || '',
          divorceYear: initialData.divorceDate?.year?.toString() || '',
          isCurrentSpouse: initialData.isCurrentSpouse,
          notes: initialData.notes || '',
        }
      : {
          type: 'parent-child',
          person1Id: preselectedPersonId || '',
          person2Id: '',
          biologicalStatus: 'biological',
          marriageYear: '',
          divorceYear: '',
          isCurrentSpouse: true,
          notes: '',
        },
  });

  const relationshipType = watch('type');
  const person1Id = watch('person1Id');

  const personOptions = useMemo(() => {
    return persons.map((p) => ({
      value: p.id,
      label: `${p.firstName} ${p.lastName}`,
    }));
  }, [persons]);

  const person2Options = useMemo(() => {
    return personOptions.filter((p) => p.value !== person1Id);
  }, [personOptions, person1Id]);

  const getPersonLabel = (type: RelationshipType, isFirst: boolean) => {
    switch (type) {
      case 'parent-child':
        return isFirst ? 'Parent' : 'Child';
      case 'spouse':
        return isFirst ? 'Person 1' : 'Person 2';
      case 'sibling':
        return isFirst ? 'Sibling 1' : 'Sibling 2';
      default:
        return isFirst ? 'Person 1' : 'Person 2';
    }
  };

  const handleFormSubmit = async (data: RelationshipFormData) => {
    const relationshipData: Omit<Relationship, 'id' | 'createdAt' | 'updatedAt'> = {
      type: data.type as RelationshipType,
      person1Id: data.person1Id,
      person2Id: data.person2Id,
      biologicalStatus: data.biologicalStatus as BiologicalStatus,
      marriageDate: data.type === 'spouse' && data.marriageYear && data.marriageYear.trim() ? { year: parseInt(data.marriageYear) } : undefined,
      divorceDate: data.type === 'spouse' && data.divorceYear && data.divorceYear.trim() ? { year: parseInt(data.divorceYear) } : undefined,
      isCurrentSpouse: data.type === 'spouse' ? data.isCurrentSpouse : undefined,
      notes: data.notes || undefined,
    };

    await onSubmit(relationshipData);
    reset();
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={initialData ? 'Edit Relationship' : 'Add Relationship'}
      size="md"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        <Select
          label="Relationship Type"
          {...register('type')}
          options={relationshipTypeOptions}
          error={errors.type?.message}
          required
        />

        <div className="grid grid-cols-2 gap-4">
          <Select
            label={getPersonLabel(relationshipType as RelationshipType, true)}
            {...register('person1Id')}
            options={personOptions}
            placeholder="Select person..."
            error={errors.person1Id?.message}
            required
          />
          <Select
            label={getPersonLabel(relationshipType as RelationshipType, false)}
            {...register('person2Id')}
            options={person2Options}
            placeholder="Select person..."
            error={errors.person2Id?.message}
            required
          />
        </div>

        <Select
          label="Relationship Status"
          {...register('biologicalStatus')}
          options={biologicalStatusOptions}
          error={errors.biologicalStatus?.message}
          required
        />

        {/* Spouse-specific fields */}
        {relationshipType === 'spouse' && (
          <div className="border-t pt-4 space-y-4">
            <h4 className="text-sm font-medium text-gray-900">Marriage Details</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Marriage Year</label>
                <input
                  type="number"
                  {...register('marriageYear')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="YYYY"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Divorce Year</label>
                <input
                  type="number"
                  {...register('divorceYear')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Leave blank if still married"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                {...register('isCurrentSpouse')}
                id="isCurrentSpouse"
                className="rounded border-gray-300"
              />
              <label htmlFor="isCurrentSpouse" className="text-sm text-gray-700">
                Currently married
              </label>
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
          <textarea
            {...register('notes')}
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Additional notes about this relationship..."
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {initialData ? 'Save Changes' : 'Add Relationship'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default RelationshipForm;
