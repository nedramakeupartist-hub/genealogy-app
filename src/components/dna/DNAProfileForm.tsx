import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { DNAProfile } from '../../types/dna';
import { Person } from '../../types/person';
import { Button, Input, Select, Modal } from '../common';

const dnaProfileSchema = z.object({
  personId: z.string().min(1, 'Please select a person'),
  testingCompany: z.enum(['ancestry', '23andme', 'myheritage', 'ftdna', 'gedmatch', 'other']),
  kitId: z.string().optional(),
  testDate: z.string().optional(),
  maternalHaplogroup: z.string().optional(),
  paternalHaplogroup: z.string().optional(),
  notes: z.string().optional(),
  rawDataFile: z.any().optional(),
});

type DNAProfileFormData = z.infer<typeof dnaProfileSchema>;

interface DNAProfileFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<DNAProfile, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  persons: Person[];
  initialData?: DNAProfile;
  preselectedPersonId?: string;
  isLoading?: boolean;
}

const testingCompanyOptions = [
  { value: 'ancestry', label: 'AncestryDNA' },
  { value: '23andme', label: '23andMe' },
  { value: 'myheritage', label: 'MyHeritage DNA' },
  { value: 'ftdna', label: 'FamilyTreeDNA' },
  { value: 'gedmatch', label: 'GEDmatch' },
  { value: 'other', label: 'Other' },
];

export function DNAProfileForm({
  isOpen,
  onClose,
  onSubmit,
  persons,
  initialData,
  preselectedPersonId,
  isLoading,
}: DNAProfileFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DNAProfileFormData>({
    resolver: zodResolver(dnaProfileSchema),
    defaultValues: initialData
      ? {
          personId: initialData.personId,
          testingCompany: initialData.testingCompany,
          kitId: initialData.kitId || '',
          testDate: initialData.testDate || '',
          maternalHaplogroup: initialData.maternalHaplogroup || '',
          paternalHaplogroup: initialData.paternalHaplogroup || '',
          notes: initialData.notes || '',
        }
      : {
          personId: preselectedPersonId || '',
          testingCompany: 'ancestry',
        },
  });

  const personOptions = persons.map((p) => ({
    value: p.id,
    label: `${p.firstName} ${p.lastName}`,
  }));

  const handleFormSubmit = async (data: DNAProfileFormData) => {
    const profileData: Omit<DNAProfile, 'id' | 'createdAt' | 'updatedAt'> = {
      personId: data.personId,
      testingCompany: data.testingCompany,
      kitId: data.kitId || undefined,
      testDate: data.testDate || undefined,
      maternalHaplogroup: data.maternalHaplogroup || undefined,
      paternalHaplogroup: data.paternalHaplogroup || undefined,
      notes: data.notes || undefined,
    };

    await onSubmit(profileData);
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
      title={initialData ? 'Edit DNA Profile' : 'Add DNA Profile'}
      size="md"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
        <Select
          label="Person"
          {...register('personId')}
          options={personOptions}
          placeholder="Select person..."
          error={errors.personId?.message}
          required
        />

        <Select
          label="Testing Company"
          {...register('testingCompany')}
          options={testingCompanyOptions}
          error={errors.testingCompany?.message}
          required
        />

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Kit ID"
            {...register('kitId')}
            placeholder="Your kit identifier"
          />
          <Input
            label="Test Date"
            type="date"
            {...register('testDate')}
          />
        </div>

        <div className="border-t pt-4">
          <h4 className="text-sm font-medium text-gray-900 mb-3">Haplogroups</h4>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Maternal (mtDNA)"
              {...register('maternalHaplogroup')}
              placeholder="e.g., H1a1"
              helperText="Passed through maternal line"
            />
            <Input
              label="Paternal (Y-DNA)"
              {...register('paternalHaplogroup')}
              placeholder="e.g., R1b1a"
              helperText="Males only"
            />
          </div>
        </div>

        <div className="border-t pt-4">
          <h4 className="text-sm font-medium text-gray-900 mb-3">Raw Data Upload</h4>
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <svg className="w-10 h-10 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="text-sm text-gray-600 mb-2">
              Upload your raw DNA data file
            </p>
            <p className="text-xs text-gray-500">
              Supports: CSV, TXT files from major testing companies
            </p>
            <input
              type="file"
              {...register('rawDataFile')}
              accept=".csv,.txt"
              className="mt-3 text-sm"
            />
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Note: Raw data is processed locally and never uploaded to external servers.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
          <textarea
            {...register('notes')}
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Additional notes about this DNA test..."
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {initialData ? 'Save Changes' : 'Add DNA Profile'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default DNAProfileForm;
