import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Person } from '../../types/person';
import { Button, Input, Select, Modal } from '../common';

const personSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  middleName: z.string().optional(),
  lastName: z.string().min(1, 'Last name is required'),
  maidenName: z.string().optional(),
  nickname: z.string().optional(),
  suffix: z.string().optional(),
  gender: z.enum(['male', 'female', 'other', 'unknown']),
  birthYear: z.string().optional(),
  birthMonth: z.string().optional(),
  birthDay: z.string().optional(),
  birthCity: z.string().optional(),
  birthState: z.string().optional(),
  birthCountry: z.string().optional(),
  deathYear: z.string().optional(),
  deathMonth: z.string().optional(),
  deathDay: z.string().optional(),
  deathCity: z.string().optional(),
  deathState: z.string().optional(),
  deathCountry: z.string().optional(),
  isLiving: z.boolean().optional(),
  occupation: z.string().optional(),
  ethnicity: z.string().optional(),
  notes: z.string().optional(),
});

type PersonFormData = z.infer<typeof personSchema>;

interface PersonFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  initialData?: Person;
  isLoading?: boolean;
}

const genderOptions = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'unknown', label: 'Unknown' },
];

export function PersonForm({ isOpen, onClose, onSubmit, initialData, isLoading }: PersonFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<PersonFormData>({
    resolver: zodResolver(personSchema),
    defaultValues: initialData
      ? {
          firstName: initialData.firstName,
          middleName: initialData.middleName || '',
          lastName: initialData.lastName,
          maidenName: initialData.maidenName || '',
          nickname: initialData.nickname || '',
          suffix: initialData.suffix || '',
          gender: initialData.gender,
          birthYear: initialData.birthDate?.year?.toString() || '',
          birthMonth: initialData.birthDate?.month?.toString() || '',
          birthDay: initialData.birthDate?.day?.toString() || '',
          birthCity: initialData.birthPlace?.city || '',
          birthState: initialData.birthPlace?.state || '',
          birthCountry: initialData.birthPlace?.country || '',
          deathYear: initialData.deathDate?.year?.toString() || '',
          deathMonth: initialData.deathDate?.month?.toString() || '',
          deathDay: initialData.deathDate?.day?.toString() || '',
          deathCity: initialData.deathPlace?.city || '',
          deathState: initialData.deathPlace?.state || '',
          deathCountry: initialData.deathPlace?.country || '',
          isLiving: initialData.isLiving || false,
          occupation: initialData.occupation?.join(', ') || '',
          ethnicity: initialData.ethnicity?.join(', ') || '',
          notes: initialData.notes || '',
        }
      : {
          firstName: '',
          lastName: '',
          gender: 'unknown',
          isLiving: false,
        },
  });

  const isLiving = watch('isLiving');

  const handleFormSubmit = async (data: PersonFormData) => {
    const personData: Omit<Person, 'id' | 'createdAt' | 'updatedAt'> = {
      firstName: data.firstName,
      middleName: data.middleName || undefined,
      lastName: data.lastName,
      maidenName: data.maidenName || undefined,
      nickname: data.nickname || undefined,
      suffix: data.suffix || undefined,
      gender: data.gender,
      isLiving: data.isLiving,
      birthDate:
        data.birthYear && data.birthYear.trim()
          ? {
              year: parseInt(data.birthYear),
              month: data.birthMonth ? parseInt(data.birthMonth) : undefined,
              day: data.birthDay ? parseInt(data.birthDay) : undefined,
            }
          : undefined,
      birthPlace:
        data.birthCity || data.birthState || data.birthCountry
          ? {
              city: data.birthCity || undefined,
              state: data.birthState || undefined,
              country: data.birthCountry || undefined,
            }
          : undefined,
      deathDate:
        data.deathYear && data.deathYear.trim() && !data.isLiving
          ? {
              year: parseInt(data.deathYear),
              month: data.deathMonth ? parseInt(data.deathMonth) : undefined,
              day: data.deathDay ? parseInt(data.deathDay) : undefined,
            }
          : undefined,
      deathPlace:
        (data.deathCity || data.deathState || data.deathCountry) && !data.isLiving
          ? {
              city: data.deathCity || undefined,
              state: data.deathState || undefined,
              country: data.deathCountry || undefined,
            }
          : undefined,
      occupation: data.occupation ? data.occupation.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      ethnicity: data.ethnicity ? data.ethnicity.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      notes: data.notes || undefined,
    };

    await onSubmit(personData);
    reset();
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={initialData ? 'Edit Person' : 'Add Person'} size="lg">
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        {/* Basic Info */}
        <div className="grid grid-cols-2 gap-4">
          <Input label="First Name" {...register('firstName')} error={errors.firstName?.message} required />
          <Input label="Middle Name" {...register('middleName')} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Last Name" {...register('lastName')} error={errors.lastName?.message} required />
          <Input label="Maiden Name" {...register('maidenName')} placeholder="If applicable" />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Input label="Nickname" {...register('nickname')} />
          <Input label="Suffix" {...register('suffix')} placeholder="Jr., Sr., III" />
          <Select label="Gender" {...register('gender')} options={genderOptions} required />
        </div>

        {/* Living Status */}
        <div className="flex items-center gap-2">
          <input type="checkbox" {...register('isLiving')} id="isLiving" className="rounded border-gray-300" />
          <label htmlFor="isLiving" className="text-sm text-gray-700">
            This person is still living
          </label>
        </div>

        {/* Birth Info */}
        <div className="border-t pt-4">
          <h4 className="text-sm font-medium text-gray-900 mb-3">Birth Information</h4>
          <div className="grid grid-cols-3 gap-4 mb-3">
            <Input label="Year" type="number" {...register('birthYear')} placeholder="YYYY" />
            <Input label="Month" type="number" {...register('birthMonth')} placeholder="1-12" />
            <Input label="Day" type="number" {...register('birthDay')} placeholder="1-31" />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Input label="City" {...register('birthCity')} />
            <Input label="State/Province" {...register('birthState')} />
            <Input label="Country" {...register('birthCountry')} />
          </div>
        </div>

        {/* Death Info (only if not living) */}
        {!isLiving && (
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium text-gray-900 mb-3">Death Information</h4>
            <div className="grid grid-cols-3 gap-4 mb-3">
              <Input label="Year" type="number" {...register('deathYear')} placeholder="YYYY" />
              <Input label="Month" type="number" {...register('deathMonth')} placeholder="1-12" />
              <Input label="Day" type="number" {...register('deathDay')} placeholder="1-31" />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Input label="City" {...register('deathCity')} />
              <Input label="State/Province" {...register('deathState')} />
              <Input label="Country" {...register('deathCountry')} />
            </div>
          </div>
        )}

        {/* Additional Info */}
        <div className="border-t pt-4">
          <h4 className="text-sm font-medium text-gray-900 mb-3">Additional Information</h4>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Occupation(s)" {...register('occupation')} placeholder="Comma separated" helperText="e.g., Teacher, Farmer" />
            <Input label="Ethnicity" {...register('ethnicity')} placeholder="Comma separated" />
          </div>
          <div className="mt-3">
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              {...register('notes')}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Additional notes about this person..."
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {initialData ? 'Save Changes' : 'Add Person'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default PersonForm;
