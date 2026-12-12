import DeliveryAddress from '../models/DeliveryAddress.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

/**
 * @desc    Get user's delivery addresses
 * @route   GET /api/v1/addresses
 * @access  Private
 */
const getAddresses = async (req, res) => {
  try {
    const addresses = await DeliveryAddress.find({ userId: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
    return sendSuccess(res, 'Delivery addresses retrieved successfully', addresses);
  } catch (error) {
    return sendError(res, `Failed to fetch addresses: ${error.message}`, 500);
  }
};

/**
 * @desc    Add new delivery address
 * @route   POST /api/v1/addresses
 * @access  Private
 */
const addAddress = async (req, res) => {
  try {
    const { recipientName, phone, streetAddress, landmark = '', city, state, pincode, addressType = 'Home', isDefault = false } = req.body;

    if (!recipientName || !phone || !streetAddress || !city || !state || !pincode) {
      return sendError(res, 'recipientName, phone, streetAddress, city, state and pincode are required.', 400);
    }

    const existingCount = await DeliveryAddress.countDocuments({ userId: req.user._id });
    const shouldBeDefault = isDefault || existingCount === 0;

    if (shouldBeDefault) {
      await DeliveryAddress.updateMany({ userId: req.user._id }, { isDefault: false });
    }

    const address = await DeliveryAddress.create({
      userId: req.user._id,
      recipientName,
      phone,
      streetAddress,
      landmark,
      city,
      state,
      pincode,
      addressType,
      isDefault: shouldBeDefault,
    });

    return sendSuccess(res, 'Delivery address added successfully', address, 201);
  } catch (error) {
    return sendError(res, `Failed to add address: ${error.message}`, 500);
  }
};

/**
 * @desc    Update delivery address
 * @route   PUT /api/v1/addresses/:id
 * @access  Private
 */
const updateAddress = async (req, res) => {
  try {
    const address = await DeliveryAddress.findOne({ _id: req.params.id, userId: req.user._id });
    if (!address) {
      return sendError(res, 'Address not found.', 404);
    }

    const { recipientName, phone, streetAddress, landmark, city, state, pincode, addressType, isDefault } = req.body;

    if (recipientName !== undefined) address.recipientName = recipientName;
    if (phone !== undefined) address.phone = phone;
    if (streetAddress !== undefined) address.streetAddress = streetAddress;
    if (landmark !== undefined) address.landmark = landmark;
    if (city !== undefined) address.city = city;
    if (state !== undefined) address.state = state;
    if (pincode !== undefined) address.pincode = pincode;
    if (addressType !== undefined) address.addressType = addressType;

    if (isDefault) {
      await DeliveryAddress.updateMany({ userId: req.user._id }, { isDefault: false });
      address.isDefault = true;
    }

    await address.save();

    return sendSuccess(res, 'Delivery address updated successfully', address);
  } catch (error) {
    return sendError(res, `Failed to update address: ${error.message}`, 500);
  }
};

/**
 * @desc    Delete delivery address
 * @route   DELETE /api/v1/addresses/:id
 * @access  Private
 */
const deleteAddress = async (req, res) => {
  try {
    const address = await DeliveryAddress.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!address) {
      return sendError(res, 'Address not found.', 404);
    }
    return sendSuccess(res, 'Delivery address removed successfully');
  } catch (error) {
    return sendError(res, `Failed to delete address: ${error.message}`, 500);
  }
};

export {
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
};
